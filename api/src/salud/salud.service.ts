import { Injectable, Logger } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection, ConnectionStates } from 'mongoose';

@Injectable()
export class SaludService {
  private readonly registro = new Logger(SaludService.name);

  constructor(@InjectConnection() private readonly conexion: Connection) {}

  /** Le manda un "ping" a MongoDB para saber si responde de verdad. */
  async baseDeDatosResponde(): Promise<boolean> {
    // Sin conexión, Mongoose dejaría el ping esperando en vez de fallar
    if (this.conexion.readyState !== ConnectionStates.connected || !this.conexion.db) return false;
    try {
      await this.conexion.db.admin().ping({ timeoutMS: 3000 });
      return true;
    } catch (error) {
      this.registro.error('MongoDB no respondió', error instanceof Error ? error.stack : undefined);
      return false;
    }
  }
}
