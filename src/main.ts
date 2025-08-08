import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { AppModule } from './app.module';

async function bootstrap() {
  // Create pure NATS microservice (no HTTP endpoints)
  const microservice = await NestFactory.createMicroservice<MicroserviceOptions>(AppModule, {
    transport: Transport.NATS,
    options: {
      servers: [process.env.NATS_URL || 'nats://nats:4222'],
    },
  });

  // Start the microservice
  await microservice.listen();
  console.log('Payment microservice is listening for NATS messages only...');
}

bootstrap();
