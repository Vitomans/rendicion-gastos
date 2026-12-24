import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Entorno } from './config/entorno';
import { configurarApp } from './configurar-app';

async function arrancar() {
  const app = await NestFactory.create(AppModule);
  configurarApp(app);
  const config = app.get<ConfigService<Entorno, true>>(ConfigService);
  await app.listen(config.get('PORT', { infer: true }));
}
void arrancar();
