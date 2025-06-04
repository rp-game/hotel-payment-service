<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

The Payment Service is a microservice component of the SaziHotel system, responsible for handling all payment-related functionality including payment processing, invoice management, transaction tracking, accounts receivable, and payment gateway integrations.

This service supports multi-tenant and multi-hotel architecture, allowing different hotel chains and individual hotels to configure and use their own payment settings and gateways.

## Features

- **Multi-tenant and Multi-hotel Support**: All operations are scoped to tenant and hotel IDs
- **Payment Processing**: Handle payments through various methods (cash, credit card, etc.)
- **Invoice Management**: Create, issue, and track invoices with line items
- **Payment Transactions**: Record and track all payment transactions
- **Accounts Receivable**: Manage outstanding payments and track payment status
- **Payment Gateway Integration**: Support for multiple payment gateways:
  - Stripe
  - OnePay
  - VNPay

## Modules

1. **Payments Module**: Core payment processing functionality
2. **Invoices Module**: Invoice generation and management
3. **Transactions Module**: Transaction recording and tracking
4. **Receivables Module**: Accounts receivable management
5. **Settings Module**: Payment gateway configuration
6. **Gateways Module**: Integration with external payment providers

## API Documentation

The Payment Service exposes RESTful APIs for all its functionality. All endpoints are documented using Swagger and can be accessed at `/api/docs` when the service is running.

### Key Endpoints

#### Payments
- `POST /api/payments` - Create a new payment
- `GET /api/payments` - Get all payments (filtered by tenant and hotel)
- `GET /api/payments/:id` - Get payment by ID
- `PATCH /api/payments/:id` - Update payment
- `POST /api/payments/:id/complete` - Mark payment as completed

#### Invoices
- `POST /api/invoices` - Create a new invoice
- `GET /api/invoices` - Get all invoices (filtered by tenant and hotel)
- `GET /api/invoices/:id` - Get invoice by ID
- `PATCH /api/invoices/:id` - Update invoice
- `POST /api/invoices/:id/issue` - Issue an invoice
- `POST /api/invoices/:id/mark-paid` - Mark invoice as paid

#### Transactions
- `POST /api/transactions` - Create a new transaction
- `GET /api/transactions` - Get all transactions (filtered by tenant and hotel)
- `GET /api/transactions/:id` - Get transaction by ID

#### Receivables
- `POST /api/receivables` - Create a new account receivable
- `GET /api/receivables` - Get all receivables (filtered by tenant and hotel)
- `GET /api/receivables/overdue` - Get all overdue receivables
- `GET /api/receivables/:id` - Get receivable by ID
- `POST /api/receivables/:id/payment` - Record a payment for a receivable
- `POST /api/receivables/:id/write-off` - Write off a receivable

#### Payment Settings
- `POST /api/settings` - Create a new payment gateway setting
- `GET /api/settings` - Get all payment settings (filtered by tenant and hotel)
- `GET /api/settings/active` - Get all active payment gateways
- `PATCH /api/settings/:id/toggle` - Toggle active status of a payment gateway

#### Payment Gateways
- `POST /api/gateways/:gateway/payment` - Process a payment through a specific gateway
- `POST /api/gateways/:gateway/refund` - Process a refund through a specific gateway
- `POST /api/gateways/:gateway/verify` - Verify a payment through a specific gateway
- `GET /api/gateways/:gateway/webhook` - Webhook endpoint for payment gateway notifications

## Project setup

```bash
$ npm install
```

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
