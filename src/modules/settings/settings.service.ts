import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PaymentSetting } from './entities/payment-setting.entity';
import { CreatePaymentSettingDto } from './dto/create-payment-setting.dto';
import { UpdatePaymentSettingDto } from './dto/update-payment-setting.dto';
import { PaymentGateway } from '../../common/enums/payment-gateway.enum';

@Injectable()
export class SettingsService {
  constructor(
    @InjectRepository(PaymentSetting)
    private readonly settingRepository: Repository<PaymentSetting>,
  ) {}

  async create(createSettingDto: CreatePaymentSettingDto): Promise<PaymentSetting> {
    // Check if setting already exists for this tenant, hotel, and gateway
    const existingSetting = await this.settingRepository.findOne({
      where: {
        tenantId: createSettingDto.tenantId,
        hotelId: createSettingDto.hotelId,
        gatewayType: createSettingDto.gatewayType,
      },
    });
    
    if (existingSetting) {
      throw new Error(`Payment setting for ${createSettingDto.gatewayType} already exists for this tenant and hotel`);
    }
    
    const setting = this.settingRepository.create(createSettingDto);
    return this.settingRepository.save(setting);
  }

  async findAll(tenantId: string, hotelId?: string): Promise<PaymentSetting[]> {
    const queryBuilder = this.settingRepository.createQueryBuilder('setting')
      .where('setting.tenantId = :tenantId', { tenantId });
    
    if (hotelId) {
      queryBuilder.andWhere('setting.hotelId = :hotelId', { hotelId });
    }
    
    return queryBuilder.getMany();
  }

  async findOne(id: string, tenantId: string): Promise<PaymentSetting> {
    const setting = await this.settingRepository.findOne({
      where: { id, tenantId },
    });
    
    if (!setting) {
      throw new NotFoundException(`Payment setting with ID ${id} not found`);
    }
    
    return setting;
  }

  async findByGateway(gatewayType: PaymentGateway, tenantId: string, hotelId?: string): Promise<PaymentSetting | null> {
    const queryBuilder = this.settingRepository.createQueryBuilder('setting')
      .where('setting.tenantId = :tenantId', { tenantId })
      .andWhere('setting.gatewayType = :gatewayType', { gatewayType });
    
    if (hotelId) {
      queryBuilder.andWhere('setting.hotelId = :hotelId', { hotelId });
    }
    
    return queryBuilder.getOne();
  }

  async findActiveGateways(tenantId: string, hotelId?: string): Promise<PaymentSetting[]> {
    const queryBuilder = this.settingRepository.createQueryBuilder('setting')
      .where('setting.tenantId = :tenantId', { tenantId })
      .andWhere('setting.isActive = :isActive', { isActive: true });
    
    if (hotelId) {
      queryBuilder.andWhere('setting.hotelId = :hotelId', { hotelId });
    }
    
    return queryBuilder.getMany();
  }

  async update(id: string, updateSettingDto: UpdatePaymentSettingDto, tenantId: string): Promise<PaymentSetting> {
    const setting = await this.findOne(id, tenantId);
    
    // Update setting properties
    Object.assign(setting, updateSettingDto);
    
    return this.settingRepository.save(setting);
  }

  async remove(id: string, tenantId: string): Promise<void> {
    const setting = await this.findOne(id, tenantId);
    await this.settingRepository.remove(setting);
  }

  async toggleActive(id: string, isActive: boolean, tenantId: string): Promise<PaymentSetting> {
    const setting = await this.findOne(id, tenantId);
    
    setting.isActive = isActive;
    
    return this.settingRepository.save(setting);
  }
}
