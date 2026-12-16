import {ValidationErrorKind} from '../dto/patient-error';
import {DataTypeDto, DataTypeTypeEnum, dataTypeAllowedValueLabels} from '@local-app/cohort/dto/data-type';

export const MAX_INLINE_ALLOWED_VALUES = 5;

const KEY_PREFIX = 'PATIENT_ERRORS.EXPECTED.';

export interface ExpectedValueLabel {
  key: string;
  params?: Record<string, string | number>;
}

/** The expected value of a patient error group, as a translation key plus params, or null when there is nothing to show. */
export function expectedValueLabel(
  kind: ValidationErrorKind | null | undefined,
  dataType: DataTypeDto | undefined,
): ExpectedValueLabel | null {
  switch (kind) {
    case ValidationErrorKind.NOT_ALLOWED_VALUE:
      return allowedValuesLabel(dataType);
    case ValidationErrorKind.REQUIRED:
    case ValidationErrorKind.DUPLICATE_ATOMIC:
      return {key: KEY_PREFIX + kind};
    case ValidationErrorKind.TYPE:
      return typeLabel(dataType);
    case ValidationErrorKind.DATE:
      return dateLabel(dataType);
    case ValidationErrorKind.MIN:
    case ValidationErrorKind.MAX:
    case ValidationErrorKind.MINLENGTH:
    case ValidationErrorKind.MAXLENGTH:
    case ValidationErrorKind.PATTERN: {
      // The kinds MIN, MAX, MINLENGTH, MAXLENGTH and PATTERN use the validation names.
      const validation = dataType?.validations?.find(v => (v.name as string) === kind);
      return validation ? {key: KEY_PREFIX + kind, params: {validator: validation.validator ?? ''}} : null;
    }
    default:
      return null;
  }
}

function allowedValuesLabel(dataType: DataTypeDto | undefined): ExpectedValueLabel | null {
  const labels = dataTypeAllowedValueLabels(dataType);
  if (!labels.length) {
    return null;
  }
  if (labels.length <= MAX_INLINE_ALLOWED_VALUES) {
    return {key: KEY_PREFIX + 'ONE_OF', params: {values: labels.join(', ')}};
  }
  return {
    key: KEY_PREFIX + 'ONE_OF_MORE',
    params: {
      values: labels.slice(0, MAX_INLINE_ALLOWED_VALUES).join(', '),
      more: labels.length - MAX_INLINE_ALLOWED_VALUES,
    },
  };
}

function typeLabel(dataType: DataTypeDto | undefined): ExpectedValueLabel | null {
  if (!dataType) {
    return null;
  }
  switch (dataType.type) {
    case DataTypeTypeEnum.INT:
    case DataTypeTypeEnum.FLOAT:
    case DataTypeTypeEnum.BOOLEAN:
      return {key: KEY_PREFIX + dataType.type};
    default:
      return {key: KEY_PREFIX + 'TYPE', params: {type: dataType.type}};
  }
}

function dateLabel(dataType: DataTypeDto | undefined): ExpectedValueLabel | null {
  switch (dataType?.type) {
    case DataTypeTypeEnum.DATE:
      return {key: KEY_PREFIX + 'DATE'};
    case DataTypeTypeEnum.DATE_TIME:
      return {key: KEY_PREFIX + 'DATE_TIME'};
    default:
      return null;
  }
}
