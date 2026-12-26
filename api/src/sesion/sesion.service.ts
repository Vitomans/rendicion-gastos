import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { createHash, randomBytes } from 'node:crypto';
import { Model, Types } from 'mongoose';
import { ClavesService } from '../asistente/claves.service';
import { AvisosService } from '../avisos/avisos.service';
import { GastosService } from '../gastos/gastos.service';
import { CuotasService } from '../ia/cuotas.service';
import { Sesion } from './sesion.schema';
import { PERSONAS, Rol, Usuario } from './usuario';

const DURACION = 24 * 60 * 60 * 1000;

const huella = (clave: string) => createHash('sha256').update(clave).digest('hex');

@Injectable()
export class SesionService {
  constructor(
    @InjectModel(Sesion.name) private readonly sesiones: Model<Sesion>,
    private readonly gastos: GastosService,
    private readonly avisos: AvisosService,
    private readonly claves: ClavesService,
    private readonly cuotas: CuotasService,
  ) {}

  /**
   * Abre una sesión. Si el visitante ya tenía una, conserva su espacio: así puede crear un gasto
   * como trabajador y después mirarlo como jefe. Si no, le crea un espacio con gastos de ejemplo,
   * y eso sí tiene un tope por conexión.
   */
  async entrar(rol: Rol, ip: string, claveAnterior?: string) {
    const anterior = await this.buscar(claveAnterior);
    if (!anterior && !(await this.cuotas.contarEntrada(ip))) {
      throw new HttpException(
        'Desde tu conexión ya se entró muchas veces hoy. Vuelve a probar mañana.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    const espacio = anterior?.espacio ?? new Types.ObjectId();
    const venceEn = anterior?.venceEn ?? new Date(Date.now() + DURACION);
    if (!anterior) {
      await this.gastos.crearEjemplos(espacio.toString(), venceEn);
      await this.avisos.crearEjemplos(espacio.toString(), venceEn);
    }

    const clave = randomBytes(32).toString('base64url');
    await this.sesiones.create({ _id: huella(clave), espacio, rol, venceEn });
    if (anterior) await this.sesiones.deleteOne({ _id: anterior._id });

    return { clave, usuario: this.aUsuario({ espacio, rol, venceEn }) };
  }

  /** Dice de quién es la clave de la cookie, o null si no existe o ya venció. */
  async usuarioDe(clave?: string): Promise<Usuario | null> {
    const sesion = await this.buscar(clave);
    return sesion && this.aUsuario(sesion);
  }

  /** Cierra la sesión y borra el espacio: los gastos de ese visitante no quedan guardados. */
  async salir(clave?: string): Promise<void> {
    const sesion = await this.buscar(clave);
    if (!sesion) return;
    await this.sesiones.deleteMany({ espacio: sesion.espacio });
    const espacio = sesion.espacio.toString();
    // Primero la clave: así un asistente conectado no alcanza a crear nada mientras se borra
    await this.claves.borrarEspacio(espacio);
    await Promise.all([this.gastos.borrarEspacio(espacio), this.avisos.borrarEspacio(espacio)]);
  }

  private async buscar(clave?: string) {
    if (!clave) return null;
    // MongoDB puede tardar un minuto en borrar lo vencido, por eso también se revisa la fecha
    return this.sesiones.findOne({ _id: huella(clave), venceEn: { $gt: new Date() } }).lean();
  }

  private aUsuario({ espacio, rol, venceEn }: Omit<Sesion, '_id'>): Usuario {
    return { ...PERSONAS[rol], rol, espacio: espacio.toString(), venceEn };
  }
}
