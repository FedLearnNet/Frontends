import {expectedValueLabel, MAX_INLINE_ALLOWED_VALUES} from './patient-error-helper';
import {ValidationErrorKind} from '../dto/patient-error';
import {DataTypeDto, DataTypeTypeEnum, DataTypeValidationNameEnum} from '@local-app/cohort/dto/data-type';

const P = 'PATIENT_ERRORS.EXPECTED.';

function dataType(overrides: Partial<DataTypeDto> = {}): DataTypeDto {
  return {name: 'DT', type: DataTypeTypeEnum.STRING, ...overrides} as DataTypeDto;
}

describe('expectedValueLabel', () => {
  it('lists up to 5 allowed values for NOT_ALLOWED_VALUE', () => {
    const dt = dataType({type: DataTypeTypeEnum.CATEGORICAL, allowedValues: ['C', 'A', 'B']});

    expect(expectedValueLabel(ValidationErrorKind.NOT_ALLOWED_VALUE, dt))
      .toEqual({key: P + 'ONE_OF', params: {values: 'A, B, C'}});
  });

  it('cuts the allowed values after 5 and counts the rest', () => {
    const dt = dataType({allowedValues: ['v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8']});

    expect(MAX_INLINE_ALLOWED_VALUES).toBe(5);
    expect(expectedValueLabel(ValidationErrorKind.NOT_ALLOWED_VALUE, dt))
      .toEqual({key: P + 'ONE_OF_MORE', params: {values: 'v1, v2, v3, v4, v5', more: 3}});
  });

  it('prefers the option labels over allowedValues', () => {
    const dt = dataType({
      allowedValues: ['raw'],
      options: [{value: 1, label: 'Label One'}, {value: 2, label: 'Label Two'}],
    });

    expect(expectedValueLabel(ValidationErrorKind.NOT_ALLOWED_VALUE, dt))
      .toEqual({key: P + 'ONE_OF', params: {values: 'Label One, Label Two'}});
  });

  it('has nothing to expect for NOT_ALLOWED_VALUE without allowed values', () => {
    expect(expectedValueLabel(ValidationErrorKind.NOT_ALLOWED_VALUE, dataType())).toBeNull();
    expect(expectedValueLabel(ValidationErrorKind.NOT_ALLOWED_VALUE, undefined)).toBeNull();
  });

  it('says a value is required for REQUIRED', () => {
    expect(expectedValueLabel(ValidationErrorKind.REQUIRED, dataType())).toEqual({key: P + 'REQUIRED'});
  });

  it('names the number or boolean type for TYPE', () => {
    expect(expectedValueLabel(ValidationErrorKind.TYPE, dataType({type: DataTypeTypeEnum.INT}))).toEqual({key: P + 'INT'});
    expect(expectedValueLabel(ValidationErrorKind.TYPE, dataType({type: DataTypeTypeEnum.FLOAT}))).toEqual({key: P + 'FLOAT'});
    expect(expectedValueLabel(ValidationErrorKind.TYPE, dataType({type: DataTypeTypeEnum.BOOLEAN}))).toEqual({key: P + 'BOOLEAN'});
  });

  it('falls back to the data type name for other TYPE errors', () => {
    expect(expectedValueLabel(ValidationErrorKind.TYPE, dataType({type: DataTypeTypeEnum.FILE})))
      .toEqual({key: P + 'TYPE', params: {type: 'FILE'}});
  });

  it('has nothing to expect for TYPE without a data type', () => {
    expect(expectedValueLabel(ValidationErrorKind.TYPE, undefined)).toBeNull();
  });

  it('distinguishes dates from date times for DATE', () => {
    expect(expectedValueLabel(ValidationErrorKind.DATE, dataType({type: DataTypeTypeEnum.DATE}))).toEqual({key: P + 'DATE'});
    expect(expectedValueLabel(ValidationErrorKind.DATE, dataType({type: DataTypeTypeEnum.DATE_TIME}))).toEqual({key: P + 'DATE_TIME'});
    expect(expectedValueLabel(ValidationErrorKind.DATE, dataType({type: DataTypeTypeEnum.STRING}))).toBeNull();
  });

  it('reads the limit from the matching validation', () => {
    const dt = dataType({
      validations: [
        {name: DataTypeValidationNameEnum.MIN, validator: '0'},
        {name: DataTypeValidationNameEnum.MAX, validator: '10'},
        {name: DataTypeValidationNameEnum.MINLENGTH, validator: '3'},
        {name: DataTypeValidationNameEnum.MAXLENGTH, validator: '8'},
        {name: DataTypeValidationNameEnum.PATTERN, validator: '^[A-Z]{3}$'},
      ],
    });

    expect(expectedValueLabel(ValidationErrorKind.MIN, dt)).toEqual({key: P + 'MIN', params: {validator: '0'}});
    expect(expectedValueLabel(ValidationErrorKind.MAX, dt)).toEqual({key: P + 'MAX', params: {validator: '10'}});
    expect(expectedValueLabel(ValidationErrorKind.MINLENGTH, dt)).toEqual({key: P + 'MINLENGTH', params: {validator: '3'}});
    expect(expectedValueLabel(ValidationErrorKind.MAXLENGTH, dt)).toEqual({key: P + 'MAXLENGTH', params: {validator: '8'}});
    expect(expectedValueLabel(ValidationErrorKind.PATTERN, dt)).toEqual({key: P + 'PATTERN', params: {validator: '^[A-Z]{3}$'}});
  });

  it('has nothing to expect when the node no longer has the validation', () => {
    expect(expectedValueLabel(ValidationErrorKind.PATTERN, dataType())).toBeNull();
    expect(expectedValueLabel(ValidationErrorKind.MIN, dataType({validations: []}))).toBeNull();
    expect(expectedValueLabel(ValidationErrorKind.MIN, undefined)).toBeNull();
  });

  it('says only one value is allowed per visit for DUPLICATE_ATOMIC', () => {
    expect(expectedValueLabel(ValidationErrorKind.DUPLICATE_ATOMIC, dataType())).toEqual({key: P + 'DUPLICATE_ATOMIC'});
  });

  it('has nothing to expect for OTHER, null and undefined kinds', () => {
    expect(expectedValueLabel(ValidationErrorKind.OTHER, dataType())).toBeNull();
    expect(expectedValueLabel(null, dataType())).toBeNull();
    expect(expectedValueLabel(undefined, dataType())).toBeNull();
  });
});
