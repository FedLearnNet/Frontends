import {DataTypeNodeDTO, DataTypes, DataTypeValidationDTO} from "@global-app/schema/dto/datatype";
import {applyEach, disabled, required, schema} from "@angular/forms/signals";

export type DatatypeForm = Required<DataTypeNodeDTO>;

export const datatypeFormInitValue: DatatypeForm = {
  id: '',
  name: '',
  label: '',
  description: '',
  type: DataTypes.STRING,
  allowNullValues: true,
  isRequired: false,
  validations: [],
  options: [],
  ontologyIds: [],
  schemaIds: []
}

export const datatypeValidationSchema = schema<DataTypeValidationDTO>((path) => {
  required(path.name);
  required(path.validator, {when: ({valueOf}) => !!valueOf(path.name)});
})

export const datatypeFormSchema = schema<DatatypeForm>((path) => {
  required(path.name);
  required(path.type);
  applyEach(path.validations, datatypeValidationSchema);
  disabled(path, { when: ({ valueOf }) => !!valueOf(path.schemaIds).length })
})
