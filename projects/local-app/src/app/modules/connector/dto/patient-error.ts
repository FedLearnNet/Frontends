export enum ValidationErrorKind {
  NOT_ALLOWED_VALUE = 'NOT_ALLOWED_VALUE',
  REQUIRED = 'REQUIRED',
  TYPE = 'TYPE',
  DATE = 'DATE',
  MIN = 'MIN',
  MAX = 'MAX',
  MINLENGTH = 'MINLENGTH',
  MAXLENGTH = 'MAXLENGTH',
  PATTERN = 'PATTERN',
  DUPLICATE_ATOMIC = 'DUPLICATE_ATOMIC',
  OTHER = 'OTHER',
}

/** One row per (schema node, error kind, given value); legacy rows (no kind) are grouped by message. */
export interface PatientErrorGroupDTO {
  groupId: number;
  schemaNodeId?: number | null;
  errorKind?: ValidationErrorKind | null;
  givenValue?: string | null;
  sourceColumns: string[];
  message: string;
  affectedPatients: number;
  errorCount: number;
}
