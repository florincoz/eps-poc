import { Module, type DynamicModule, type Provider } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { getEpsDatabaseOptions } from './eps-database.options';

@Module({})
export class EpsSqlDatabaseModule {
  static forRoot(): DynamicModule {
    return {
      module: EpsSqlDatabaseModule,
      imports: [TypeOrmModule.forRootAsync({ useFactory: getEpsDatabaseOptions })],
    };
  }

  static forFeature(entities: Function[], repositories: Provider[]): DynamicModule {
    return {
      module: EpsSqlDatabaseModule,
      imports: [TypeOrmModule.forFeature(entities)],
      providers: repositories,
      exports: repositories,
    };
  }
}
