import {Component, inject, signal, input, computed, linkedSignal, debounced} from '@angular/core';
import {MatButtonModule} from "@angular/material/button";
import {MatInputModule} from "@angular/material/input";
import {MatFormFieldModule} from "@angular/material/form-field";
import {DataTypeService} from "@global-app/schema/services/datatype.service";
import {DataTypes, DataTypeValidationType} from "../../dto/datatype";
import {MatSelectModule} from "@angular/material/select";
import {MatChipEditedEvent, MatChipInputEvent, MatChipsModule} from "@angular/material/chips";
import {COMMA, ENTER} from "@angular/cdk/keycodes";
import {MatIconModule} from "@angular/material/icon";
import {MatTooltipModule} from "@angular/material/tooltip";
import {TranslatePipe} from "@ngx-translate/core";
import {dataTypeCombinations} from "@global-app/schema/model/datatype";
import {Router} from "@angular/router";
import {HeaderComponent} from "@shared-lib/components/header/header.component";
import {PageWrapperComponent} from "@shared-lib/components/page-wrapper/page-wrapper.component";
import {InfoCardComponent} from "@shared-lib/components/info-card/info-card.component";
import {BadgeComponent} from "@shared-lib/components/badge/badge.component";
import {BtnComponent} from "@shared-lib/components/btn/btn.component";
import {MatCardModule} from "@angular/material/card";
import {MatSlideToggleModule} from "@angular/material/slide-toggle";
import {form, FormField, FormRoot} from "@angular/forms/signals";
import {datatypeFormInitValue, datatypeFormSchema} from "@global-app/schema/model/datatype-form";
import {firstValueFrom} from "rxjs";

@Component({
  selector: 'app-detail-datatype',
  templateUrl: './detail-datatype.component.html',
  styleUrl: './detail-datatype.component.scss',
  imports: [
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatSelectModule,
    MatChipsModule,
    MatIconModule,
    MatTooltipModule,
    TranslatePipe,
    HeaderComponent,
    PageWrapperComponent,
    InfoCardComponent,
    BadgeComponent,
    BtnComponent,
    MatCardModule,
    MatSlideToggleModule,
    FormRoot,
    FormField,
  ]
})
export class DetailDatatypeComponent {
  private readonly router = inject(Router);
  private readonly dataTypeService = inject(DataTypeService);

  readonly dataTypeId = input<string>();

  protected readonly DataTypes = DataTypes;
  protected readonly types = dataTypeCombinations;
  protected readonly separatorKeysCodes = [ENTER, COMMA] as const;

  protected readonly dataTypeResource = this.dataTypeService.resource(this.dataTypeId);
  private readonly dataTypeFormValue = linkedSignal(() => {

    if (this.dataTypeResource.hasValue()) {
      const value = this.dataTypeResource.value();

      return {
        ...datatypeFormInitValue,
        ...value,
        validations: (value.validations ?? [])
          .filter(validation => validation.name !== DataTypeValidationType.REQUIRED),
        options: value.options ?? [],
        allowNullValues: value.allowNullValues ?? true,
        isRequired: value.isRequired ?? false,
      }
    }

    return datatypeFormInitValue;
  });

  protected readonly availableValidators = computed(() => {
    const type = this.types.find(type => type.value === this.dataTypeFormValue().type);
    return type?.possibleValidators || [];
  });

  private readonly dataTypeForm = form(
    this.dataTypeFormValue,
    datatypeFormSchema,
    {
      submission: {
        action: async () => await this.handleSubmit(),
        onInvalid: async (form) => {
          form().markAsTouched();
        }
      }
    }
  );

  protected readonly pageTitle = computed(() => {
    const data = this.dataTypeFormValue();
    if (data.id) {
      return data.name || 'Datatype detail';
    } else {
      return 'Create data type';
    }
  });

  protected readonly pageDescription = computed(() => {

    if (this.dataTypeForm().disabled()) {
      return `Used by ${this.dataTypeFormValue().schemaIds?.length ?? 0} schemas. Editing is locked to protect existing data contracts.`;
    }

    return 'Define how a shared data standard accepts values, nulls and validation rules.';

  });

  protected readonly hasUnsavedRules = computed(() =>
    this.dataTypeFormValue().type === DataTypes.CATEGORICAL
      ? this.dataTypeForm.options().dirty()
      : this.dataTypeForm.validations().dirty()
  );

  protected readonly toCheckValue = signal('');
  private readonly debouncedToCheckValue = debounced(() => this.toCheckValue().trim(), 400);

  protected readonly checkValidationResource = this.dataTypeService.checkValidationResource(
    this.dataTypeId,
    computed(() => this.hasUnsavedRules() ? undefined : this.debouncedToCheckValue.value())
  );

  protected readonly checkResult = computed(() =>
    this.checkValidationResource.hasValue() ? this.checkValidationResource.value() : undefined
  );

  protected addValidator() {
    this.dataTypeForm.validations().value.update((old) => [
      ...old,
      {name: '', validator: '', message: ''}
    ]);
    this.dataTypeForm.validations().markAsDirty();
  }

  protected removeValidator(index: number) {
    this.dataTypeForm.validations().value.update((old) => old.filter((_, i) => i !== index));
    this.dataTypeForm.validations().markAsDirty();
  }

  protected addOption(event: MatChipInputEvent): void {
    const value = event.value.trim();

    if (!this.dataTypeForm.options().value().includes(value)) {
      this.removeOption(value);
      this.dataTypeForm.options().value.update((old) => [...old, value])
      this.dataTypeForm.options().markAsDirty();
    }

    event.chipInput!.clear();
  }

  protected removeOption(option: string) {
    this.dataTypeForm.options().value.update((old) => [
      ...old.filter(currentOption => currentOption !== option)
    ])
    this.dataTypeForm.options().markAsDirty();
  }

  protected editOption(option: string, event: MatChipEditedEvent) {
    const value = event.value.trim();
    if (!value) {
      return;
    }
    this.dataTypeForm.options().value.update((old) => [
      ...old.map((opt) => option === opt ? value : opt)
    ]);
    this.dataTypeForm.options().markAsDirty();
  }

  protected clearTypeSpecificRules() {
    this.dataTypeForm.validations().value.set([]);
    this.dataTypeForm.options().value.set([]);
    this.dataTypeForm.validations().markAsDirty();
    this.dataTypeForm.options().markAsDirty();
  }

  private async handleSubmit() {

    const dataType = this.dataTypeForm().value();

    const request = dataType.id
      ? this.dataTypeService.update(dataType)
      : this.dataTypeService.persist(dataType);

    try {
      const response = await firstValueFrom(request);
      this.dataTypeForm().reset();

      if (response.id) {
        await this.router.navigate(['/data-modelling', 'data-types', response.id]);
      } else {
        await this.router.navigate(['/data-modelling', 'data-types']);
      }
    } catch (error) {
      console.log(error);
    }


    // request.subscribe({
    //   next: (saved) => {
    //     const savedId = saved.id ?? data.id;
    //     if (savedId) {
    //       this.router.navigate(['/data-modelling/data-types', savedId]);
    //     } else {
    //       this.router.navigate(['/data-modelling/data-types']);
    //     }
    //   },
    //   error: (err) => {
    //     this.saving.set(false);
    //     this.error.set(err?.message ?? 'Error saving datatype.');
    //   },
    // });
  }

}
