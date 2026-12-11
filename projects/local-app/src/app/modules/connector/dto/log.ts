import {BaseDto} from "@shared-lib/base/base-dto";
import {ValidationErrorKind} from "./patient-error";

export interface RunMessageLogDTO extends BaseDto {
  process?: string;
  type?: string;
  message: string;
  runId?: number;
  severity?: string;
  caller?: string;
  stackTrace?: string;
  group?: string;
}


export interface ConnectorRunPatientLogDTO extends BaseDto {
  patientId?: string;
  field?: string;
  message: string;
  level: string;
  logType?: string;
  runId?: number;
  schemaNodeId?: number | null;
  sourceColumn?: string | null;
  givenValue?: string | null;
  errorKind?: ValidationErrorKind | null;
}

export interface RunErrorLogListResponseDTO {
  logs: ConnectorRunPatientLogDTO[];
}

export interface ConnectorRunLogRowDTO extends BaseDto {
  message: string;
  level: string;
  runId?: number;
}
