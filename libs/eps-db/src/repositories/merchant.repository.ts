import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MerchantEntity } from '../entities/merchant.entity';
import type { CreateAccountInputInterface } from '../interfaces/create-account-input.interface';
import { normalizeEmail } from './normalize-email.utils';

@Injectable()
export class MerchantRepository {
  constructor(
    @InjectRepository(MerchantEntity)
    private readonly merchants: Repository<MerchantEntity>,
  ) {}

  async create(input: CreateAccountInputInterface): Promise<MerchantEntity> {
    const merchant = await this.merchants.save({
      email: normalizeEmail(input.email),
      displayName: input.displayName,
      passwordHash: input.passwordHash,
    });
    return this.merchants.findOneByOrFail({ id: merchant.id });
  }

  findActiveById(id: string): Promise<MerchantEntity | null> {
    return this.merchants.findOneBy({ id, isActive: true });
  }

  findForLogin(email: string): Promise<MerchantEntity | null> {
    return this.merchants
      .createQueryBuilder('merchant')
      .addSelect('merchant.passwordHash')
      .where('merchant.email = :email AND merchant.isActive = TRUE', {
        email: normalizeEmail(email),
      })
      .getOne();
  }

  async updateDisplayName(
    id: string,
    sessionVersion: number,
    displayName: string,
  ): Promise<boolean> {
    const { affected } = await this.merchants.update(
      { id, sessionVersion, isActive: true },
      { displayName },
    );
    return affected === 1;
  }

  async revokeSessions(id: string, sessionVersion: number): Promise<void> {
    await this.merchants.increment({ id, sessionVersion, isActive: true }, 'sessionVersion', 1);
  }
}
