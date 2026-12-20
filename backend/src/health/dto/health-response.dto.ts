import { HealthStatus } from '../health-status.enum';

export class HealthResponseDto {
  status: HealthStatus;
  /** Seconds since the process started. */
  uptime: number;

  static from(uptime: number): HealthResponseDto {
    const dto = new HealthResponseDto();
    dto.status = HealthStatus.OK;
    dto.uptime = uptime;
    return dto;
  }
}
