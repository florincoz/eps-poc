import { AnalyticsCaptureRepository, EpsSqlDatabaseModule } from '@eps-nibiru/eps-db';
import { Module } from '@nestjs/common';
import { AnalyticsCaptureService } from './analytics-capture.service';

@Module({
  imports: [EpsSqlDatabaseModule.forFeature([], [AnalyticsCaptureRepository])],
  providers: [AnalyticsCaptureService],
  exports: [AnalyticsCaptureService],
})
export class AnalyticsCaptureModule {}
