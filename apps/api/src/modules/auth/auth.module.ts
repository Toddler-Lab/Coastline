import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { WorkspacesModule } from '../workspaces/workspaces.module';
import { AuthController } from './auth.controller';
import { AuthRateLimitService } from './auth-rate-limit.service';
import { AuthService } from './auth.service';

@Module({
  imports: [AuditModule, WorkspacesModule],
  controllers: [AuthController],
  providers: [AuthService, AuthRateLimitService],
  exports: [AuthService, AuthRateLimitService],
})
export class AuthModule {}
