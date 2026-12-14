import {ComponentFixture, TestBed} from '@angular/core/testing';
import {provideZonelessChangeDetection} from '@angular/core';
import {provideHttpClient} from '@angular/common/http';
import {provideHttpClientTesting} from '@angular/common/http/testing';
import {MAT_DIALOG_DATA, MatDialog, MatDialogRef} from '@angular/material/dialog';
import {By} from '@angular/platform-browser';
import {of} from 'rxjs';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {
  PatientErrorGroupDialogComponent,
  PatientErrorGroupDialogData
} from './patient-error-group-dialog.component';
import {ConnectorRunService} from '../../../../services/run.service';
import {PatientErrorGroupDTO, ValidationErrorKind} from '../../../../dto/patient-error';
import {ConnectorRunPatientLogDTO} from '../../../../dto/log';
import {LogPage} from '../../../../../logs/dto/page';
import {SchemaNodeDto, SchemaNodeTypeEnum} from '@local-app/cohort/dto/schema';
import {DataTypeTypeEnum} from '@local-app/cohort/dto/data-type';
import {
  SchemaNodeDetailDialogComponent
} from '@local-app/cohort/components/schema-node-detail-dialog/schema-node-detail-dialog.component';

const node = {
  id: 21,
  name: 'Diabetes type',
  nodeType: SchemaNodeTypeEnum.ATOMIC_ATTRIBUTE,
  ontology: {},
  dataType: {type: DataTypeTypeEnum.CATEGORICAL, allowedValues: ['Type 1', 'Type 2']},
} as unknown as SchemaNodeDto;

const group: PatientErrorGroupDTO = {
  groupId: 101, schemaNodeId: 21, errorKind: ValidationErrorKind.NOT_ALLOWED_VALUE, givenValue: 'Diabetes Typ 1',
  sourceColumns: ['cat'], message: 'Value Diabetes Typ 1 is not allowed', affectedPatients: 2, errorCount: 2,
};

const errorRows: ConnectorRunPatientLogDTO[] = [
  {id: 1, patientId: 'P1', sourceColumn: 'cat', givenValue: 'Diabetes Typ 1', message: 'm', level: 'ERROR'} as ConnectorRunPatientLogDTO,
  {id: 2, patientId: 'P2', sourceColumn: 'cat', givenValue: 'Diabetes Typ 1', message: 'm', level: 'ERROR'} as ConnectorRunPatientLogDTO,
];

describe('PatientErrorGroupDialogComponent', () => {
  let fixture: ComponentFixture<PatientErrorGroupDialogComponent>;
  let runService: jasmine.SpyObj<ConnectorRunService>;
  let dialog: jasmine.SpyObj<MatDialog>;

  function page(results: ConnectorRunPatientLogDTO[], totalCount = results.length): LogPage<ConnectorRunPatientLogDTO> {
    return {page: 0, pageSize: 25, totalCount, results};
  }

  async function search(text: string): Promise<void> {
    const input = fixture.nativeElement.querySelector('input.patient-search') as HTMLInputElement;
    input.value = text;
    input.dispatchEvent(new Event('input'));
    await new Promise(resolve => setTimeout(resolve, 400));
    fixture.detectChanges();
    await fixture.whenStable();
  }

  beforeEach(async () => {
    runService = jasmine.createSpyObj('ConnectorRunService', ['getPatientErrorGroupErrors']);
    runService.getPatientErrorGroupErrors.and.returnValue(of(page(errorRows)));
    dialog = jasmine.createSpyObj('MatDialog', ['open']);

    await TestBed.configureTestingModule({
      imports: [PatientErrorGroupDialogComponent, TranslateModule.forRoot()],
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(),
        provideHttpClientTesting(),
        {provide: ConnectorRunService, useValue: runService},
        {provide: MatDialog, useValue: dialog},
        {provide: MatDialogRef, useValue: jasmine.createSpyObj('MatDialogRef', ['close', 'updateSize'])},
        {provide: MAT_DIALOG_DATA, useValue: {runId: 7, group, node} satisfies PatientErrorGroupDialogData},
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('en', {
      PATIENT_ERRORS: {
        DIALOG_TITLE: 'Affected patients',
        EXPECTED: {ONE_OF: 'One of: {{values}}'},
      },
    });
    translate.use('en');
  });

  async function render(): Promise<void> {
    fixture = TestBed.createComponent(PatientErrorGroupDialogComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('shows the node, given value, expected value and message of the group in the header', async () => {
    await render();

    const header = (fixture.nativeElement.querySelector('.group-header') as HTMLElement).textContent!;
    expect(header).toContain('Diabetes type');
    expect(header).toContain('Diabetes Typ 1');
    expect(header).toContain('One of: Type 1, Type 2');
    expect(header).toContain('Value Diabetes Typ 1 is not allowed');
  });

  it('lists the patients of the group from the server', async () => {
    await render();

    const ids = Array.from(fixture.nativeElement.querySelectorAll('td.cdk-column-patientId')).map(c => (c as HTMLElement).textContent!.trim());
    expect(ids).toEqual(['P1', 'P2']);
    expect(runService.getPatientErrorGroupErrors).toHaveBeenCalledWith(7, 101, 0, 25, undefined);
  });

  it('searches the server by patient id on the first page after the debounce', async () => {
    runService.getPatientErrorGroupErrors.and.returnValue(of(page(errorRows, 60)));
    await render();
    (fixture.debugElement.query(By.css('button.mat-mdc-paginator-navigation-next')).nativeElement as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(runService.getPatientErrorGroupErrors).toHaveBeenCalledWith(7, 101, 1, 25, undefined);

    await search('p1');

    expect(runService.getPatientErrorGroupErrors.calls.mostRecent().args).toEqual([7, 101, 0, 25, 'p1']);
  });

  it('does not search again when the text differs only by surrounding whitespace', async () => {
    await render();
    await search('p1');
    const calls = runService.getPatientErrorGroupErrors.calls.count();

    await search('p1 ');

    expect(runService.getPatientErrorGroupErrors.calls.count()).toBe(calls);
  });

  it('opens the schema node dialog from the header node link', async () => {
    await render();

    (fixture.nativeElement.querySelector('.group-header button.node-link') as HTMLButtonElement).click();

    expect(dialog.open).toHaveBeenCalledTimes(1);
    expect(dialog.open).toHaveBeenCalledWith(SchemaNodeDetailDialogComponent, jasmine.objectContaining({data: node}));
  });
});
