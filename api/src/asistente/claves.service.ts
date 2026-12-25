import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { createHash, randomBytes } from 'node:crypto';
import { Model, Types } from 'mongoose';
import { PERSONAS, type Usuario } from '../sesion/usuario';
import { ClaveDeAsistente } from './clave.schema';

const huellaDe = (clave: string) => createHash('sha256').update(clave).digest('hex');

@Injectable()
export class ClavesService {
  constructor(
    @InjectModel(ClaveDeAsistente.name) private readonly claves: Model<ClaveDeAsistente>,
  ) {}

  async estado(usuario: Usuario) {
    const clave = await this.claves.findOne(suya(usuario)).lean();
    return { conectado: Boolean(clave), usadaEn: clave?.usadaEn ?? null };
  }

  /** Crea una clave que dura lo mismo que el espacio. La anterior deja de servir. */
  async crear(usuario: Usuario): Promise<{ clave: string }> {
    const clave = `cuadra_${randomBytes(32).toString('base64url')}`;
    await this.claves.updateOne(
      suya(usuario),
      { huella: huellaDe(clave), usadaEn: null, venceEn: usuario.venceEn },
      { upsert: true },
    );
    return { clave };
  }

  async borrar(usuario: Usuario): Promise<void> {
    await this.claves.deleteOne(suya(usuario));
  }

  async borrarEspacio(espacio: string): Promise<void> {
    await this.claves.deleteMany({ espacio });
  }

  /** De quién es una clave, o null si no existe o ya venció. */
  async usuarioDe(clave: string): Promise<Usuario | null> {
    const ahora = new Date();
    const encontrada = await this.claves
      .findOneAndUpdate({ huella: huellaDe(clave), venceEn: { $gt: ahora } }, { usadaEn: ahora })
      .lean();
    if (!encontrada) return null;
    const { rol, espacio, venceEn } = encontrada;
    return { ...PERSONAS[rol], rol, espacio: espacio.toString(), venceEn };
  }
}

const suya = ({ espacio, rol }: Usuario) => ({ espacio: new Types.ObjectId(espacio), rol });
