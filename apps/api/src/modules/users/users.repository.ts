import { Injectable } from '@nestjs/common';
import {
  AccountTokenPurpose,
  type DiscoveryMode,
  Prisma,
  type User,
} from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

export interface NewUser {
  email: string;
  passwordHash: string;
  displayName: string;
  usageMetricsConsentAt: Date | null;
  usageMetricsConsentVersion: number | null;
  usageMetricsConsentVersionAt: Date | null;
}

export interface UserChanges {
  discoveryMode?: DiscoveryMode | undefined;
  usageMetricsConsent?: boolean | undefined;
  usageMetricsConsentVersion?: number | undefined;
}

const UNIQUE_VIOLATION = 'P2002';

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  // O índice único do e-mail decide a corrida entre dois cadastros simultâneos: null se já existe.
  async createIfEmailFree(data: NewUser): Promise<User | null> {
    try {
      return await this.prisma.user.create({ data });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === UNIQUE_VIOLATION
      ) {
        return null;
      }
      throw error;
    }
  }

  findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  // Numa transação: consome o token de redefinição, se houver, grava o hash novo e encerra as
  // sessões e os links de redefinição pendentes. false se outro pedido já usou o token.
  replacePassword(userId: string, passwordHash: string, consumedTokenId?: string) {
    return this.prisma.$transaction(async (tx) => {
      if (consumedTokenId) {
        const { count } = await tx.accountToken.deleteMany({ where: { id: consumedTokenId } });
        if (count === 0) return false;
      }
      await tx.user.update({ where: { id: userId }, data: { passwordHash } });
      await tx.session.deleteMany({ where: { userId } });
      await tx.accountToken.deleteMany({
        where: { userId, purpose: AccountTokenPurpose.PASSWORD_RESET },
      });
      return true;
    });
  }

  // Numa transação: consome o token de confirmação e grava a data, mantendo a primeira se o
  // e-mail já estava confirmado. false se outro pedido já usou o token.
  confirmEmail(userId: string, consumedTokenId: string, now: Date) {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.accountToken.deleteMany({ where: { id: consumedTokenId } });
      if (count === 0) return false;
      await tx.user.updateMany({
        where: { id: userId, emailConfirmedAt: null },
        data: { emailConfirmedAt: now },
      });
      return true;
    });
  }

  // Numa transação: apaga a conta, que leva pela cascata tudo o que é dela (um teste confere que
  // toda relação com o User é em cascata), e conta a exclusão só pela data. false se a conta já
  // tinha sido apagada por outro pedido.
  deleteAccount(id: string, deletedOn: Date) {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.user.deleteMany({ where: { id } });
      if (count === 0) return false;
      await tx.accountDeletion.create({ data: { deletedOn } });
      return true;
    });
  }

  // Numa transação: o consentimento dado de novo mantém a data do primeiro, e o retirado apaga os
  // eventos de uso ligados à conta (B-100). A versão do texto só sobe, com a data em que o texto
  // novo foi aceito; o mesmo texto aceito de novo mantém a data (B-107).
  update(
    id: string,
    { discoveryMode, usageMetricsConsent, usageMetricsConsentVersion: version = 1 }: UserChanges,
    now: Date,
  ) {
    return this.prisma.$transaction(async (tx) => {
      if (usageMetricsConsent === false)
        await tx.productEvent.deleteMany({ where: { userId: id } });
      if (usageMetricsConsent) {
        await tx.user.updateMany({
          where: { id, usageMetricsConsentAt: null },
          data: { usageMetricsConsentAt: now },
        });
        await tx.user.updateMany({
          where: {
            id,
            OR: [
              { usageMetricsConsentVersion: null },
              { usageMetricsConsentVersion: { lt: version } },
            ],
          },
          data: { usageMetricsConsentVersion: version, usageMetricsConsentVersionAt: now },
        });
      }
      return tx.user.update({
        where: { id },
        data: {
          ...(discoveryMode && { discoveryMode }),
          ...(usageMetricsConsent === false && {
            usageMetricsConsentAt: null,
            usageMetricsConsentVersion: null,
            usageMetricsConsentVersionAt: null,
          }),
        },
      });
    });
  }
}
