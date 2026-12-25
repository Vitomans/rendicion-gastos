import { SendMessageCommand, SQSClient, type SQSClientConfig } from '@aws-sdk/client-sqs';

/** La fila de fotos por leer. Solo existe con FILA=aws: sin ella, la API lee en el momento. */
export abstract class Fila {
  abstract poner(foto: string): Promise<void>;
}

/** La fila en SQS. Al otro lado está la Lambda (src/lambda.ts), que lee cada foto. */
export class FilaSqs extends Fila {
  private readonly sqs: SQSClient;

  constructor(
    private readonly url: string,
    conexion: SQSClientConfig,
  ) {
    super();
    this.sqs = new SQSClient(conexion);
  }

  /** Por la fila va solo el id: la foto se queda en S3. */
  async poner(foto: string): Promise<void> {
    await this.sqs.send(
      new SendMessageCommand({ QueueUrl: this.url, MessageBody: JSON.stringify({ foto }) }),
    );
  }
}
