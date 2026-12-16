import {ComponentFixture, TestBed} from '@angular/core/testing';
import {provideZonelessChangeDetection} from '@angular/core';
import {provideHttpClient} from '@angular/common/http';
import {provideHttpClientTesting} from '@angular/common/http/testing';
import {By} from '@angular/platform-browser';
import {MatDialog} from '@angular/material/dialog';
import {of, throwError} from 'rxjs';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {PatientErrorGroupsComponent} from './patient-error-groups.component';
import {PatientErrorGroupDialogComponent} from '../patient-error-group-dialog/patient-error-group-dialog.component';
import {ConnectorRunService} from '../../../../services/run.service';
import {PatientErrorGroupDTO, ValidationErrorKind} from '../../../../dto/patient-error';
import {LogPage} from '../../../../../logs/dto/page';
import {SchemaNodeNestedDto, SchemaNodeTypeEnum, SchemaRootNodeDto} from '@local-app/cohort/dto/schema';
import {DataTypeTypeEnum} from '@local-app/cohort/dto/data-type';
import {
  SchemaNodeDetailDialogComponent
} from '@local-app/cohort/components/schema-node-detail-dialog/schema-node-detail-dialog.component';

const categoricalNode = {
  id: 21,
  name: 'Diabetes type',
  nodeType: SchemaNodeTypeEnum.ATOMIC_ATTRIBUTE,
  ontology: {},
  dataType: {
    type: DataTypeTypeEnum.CATEGORICAL,
    allowedValues: ['Opt 1', 'Opt 2', 'Opt 3', 'Opt 4', 'Opt 5', 'Opt 6', 'Opt 7'],
  },
  childNodes: [],
} as unknown as SchemaNodeNestedDto;

const floatNode = {
  id: 14,
  name: 'HbA1c',
  nodeType: SchemaNodeTypeEnum.ATOMIC_ATTRIBUTE,
  ontology: {},
  dataType: {type: DataTypeTypeEnum.FLOAT},
  childNodes: [],
} as unknown as SchemaNodeNestedDto;

const schemaRoot = {id: 1, name: 'Root', nodeType: SchemaNodeTypeEnum.ROOT, childNodes: [categoricalNode, floatNode]} as unknown as SchemaRootNodeDto;

const typoGroup: PatientErrorGroupDTO = {
  groupId: 101, schemaNodeId: 21, errorKind: ValidationErrorKind.NOT_ALLOWED_VALUE, givenValue: 'Diabetes Typ 1',
  sourceColumns: ['cat'], message: 'Value Diabetes Typ 1 is not allowed', affectedPatients: 3, errorCount: 3,
};
const requiredGroup: PatientErrorGroupDTO = {
  groupId: 102, schemaNodeId: 14, errorKind: ValidationErrorKind.REQUIRED, givenValue: '',
  sourceColumns: ['hba1c'], message: 'Value is required', affectedPatients: 1, errorCount: 1,
};
const legacyGroup: PatientErrorGroupDTO = {
  groupId: 103, schemaNodeId: null, errorKind: null, givenValue: null,
  sourceColumns: [], message: 'Legacy message M', affectedPatients: 2, errorCount: 2,
};

describe('PatientErrorGroupsComponent', () => {
  let fixture: ComponentFixture<PatientErrorGroupsComponent>;
  let runService: jasmine.SpyObj<ConnectorRunService>;
  let dialog: jasmine.SpyObj<MatDialog>;

  function page(results: PatientErrorGroupDTO[], totalCount = results.length): LogPage<PatientErrorGroupDTO> {
    return {page: 0, pageSize: 25, totalCount, results};
  }

  async function render(groups: LogPage<PatientErrorGroupDTO>): Promise<void> {
    runService.getPatientErrorGroups.and.returnValue(of(groups));
    fixture = TestBed.createComponent(PatientErrorGroupsComponent);
    fixture.componentRef.setInput('runId', 7);
    fixture.componentRef.setInput('schemaRoot', schemaRoot);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function rows(): HTMLElement[] {
    return Array.from(fixture.nativeElement.querySelectorAll('tr.mat-mdc-row'));
  }

  function cell(row: HTMLElement, column: string): string {
    return (row.querySelector(`td.cdk-column-${column}`)?.textContent ?? '').replace(/\s+/g, ' ').trim();
  }

  beforeEach(async () => {
    runService = jasmine.createSpyObj('ConnectorRunService', ['getPatientErrorGroups']);
    dialog = jasmine.createSpyObj('MatDialog', ['open']);

    await TestBed.configureTestingModule({
      imports: [PatientErrorGroupsComponent, TranslateModule.forRoot()],
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(),
        provideHttpClientTesting(),
        {provide: ConnectorRunService, useValue: runService},
        {provide: MatDialog, useValue: dialog},
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('en', {
      GRID: {NO_DATA_FOUND: 'No data found'},
      PATIENT_ERRORS: {
        EMPTY_VALUE: '(empty)',
        EXPECTED: {ONE_OF_MORE: 'One of: {{values}} +{{more}} more', REQUIRED: 'A value (required)'},
      },
    });
    translate.use('en');
  });

  it('shows one row per group with node, column, given value, expected value and affected patients', async () => {
    await render(page([typoGroup, requiredGroup, legacyGroup]));

    expect(rows().length).toBe(3);
    const first = rows()[0];
    expect(cell(first, 'schemaNode')).toBe('Diabetes type');
    expect(cell(first, 'sourceColumns')).toBe('cat');
    expect(cell(first, 'givenValue')).toBe('Diabetes Typ 1');
    expect(cell(first, 'expected')).toBe('One of: Opt 1, Opt 2, Opt 3, Opt 4, Opt 5 +2 more');
    expect(cell(first, 'message')).toBe('Value Diabetes Typ 1 is not allowed');
    expect(cell(first, 'affectedPatients')).toBe('3');
  });

  it('marks an empty given value', async () => {
    await render(page([typoGroup, requiredGroup, legacyGroup]));

    const second = rows()[1];
    expect(cell(second, 'schemaNode')).toBe('HbA1c');
    expect(cell(second, 'givenValue')).toBe('(empty)');
    expect(cell(second, 'expected')).toBe('A value (required)');
  });

  it('shows a legacy group by message with empty node, given value and expected cells', async () => {
    await render(page([typoGroup, requiredGroup, legacyGroup]));

    const third = rows()[2];
    expect(cell(third, 'message')).toBe('Legacy message M');
    expect(cell(third, 'schemaNode')).toBe('');
    expect(cell(third, 'givenValue')).toBe('');
    expect(cell(third, 'expected')).toBe('');
    expect(third.querySelector('button.node-link')).toBeNull();
  });

  it('opens the schema node dialog from the node link without opening the group dialog', async () => {
    await render(page([typoGroup]));

    (rows()[0].querySelector('button.node-link') as HTMLButtonElement).click();

    expect(dialog.open).toHaveBeenCalledTimes(1);
    expect(dialog.open).toHaveBeenCalledWith(SchemaNodeDetailDialogComponent, jasmine.objectContaining({data: categoricalNode}));
  });

  it('does not open the group dialog when Enter is pressed on the node link', async () => {
    await render(page([typoGroup]));

    (rows()[0].querySelector('button.node-link') as HTMLButtonElement)
      .dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));

    expect(dialog.open).not.toHaveBeenCalled();
  });

  it('opens the group dialog when a row is clicked', async () => {
    await render(page([typoGroup]));

    rows()[0].click();

    expect(dialog.open).toHaveBeenCalledTimes(1);
    const [component, config] = dialog.open.calls.mostRecent().args as [unknown, {data: {runId: number; group: PatientErrorGroupDTO}}];
    expect(component).toBe(PatientErrorGroupDialogComponent);
    expect(config.data.runId).toBe(7);
    expect(config.data.group.groupId).toBe(101);
  });

  it('asks the server for the other sort direction when the Affected patients header is clicked', async () => {
    await render(page([typoGroup]));
    expect(runService.getPatientErrorGroups).toHaveBeenCalledWith(7, 0, 25, 'DESC');

    (fixture.nativeElement.querySelector('th.mat-column-affectedPatients') as HTMLElement).click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(runService.getPatientErrorGroups).toHaveBeenCalledWith(7, 0, 25, 'ASC');
  });

  it('returns to the first page when the sort direction changes', async () => {
    await render(page([typoGroup], 60));
    (fixture.debugElement.query(By.css('button.mat-mdc-paginator-navigation-next')).nativeElement as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(runService.getPatientErrorGroups).toHaveBeenCalledWith(7, 1, 25, 'DESC');

    (fixture.nativeElement.querySelector('th.mat-column-affectedPatients') as HTMLElement).click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(runService.getPatientErrorGroups.calls.mostRecent().args).toEqual([7, 0, 25, 'ASC']);
  });

  it('opens the group dialog when Enter or Space is pressed on a focused row', async () => {
    await render(page([typoGroup]));

    rows()[0].dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
    expect(dialog.open).toHaveBeenCalledTimes(1);

    const space = new KeyboardEvent('keydown', {key: ' ', bubbles: true, cancelable: true});
    rows()[0].dispatchEvent(space);
    expect(dialog.open).toHaveBeenCalledTimes(2);
    expect(space.defaultPrevented).toBeTrue();
  });

  it('does not open the group dialog when Space is pressed on the node link', async () => {
    await render(page([typoGroup]));

    (rows()[0].querySelector('button.node-link') as HTMLButtonElement)
      .dispatchEvent(new KeyboardEvent('keydown', {key: ' ', bubbles: true}));

    expect(dialog.open).not.toHaveBeenCalled();
  });

  it('offers a retry after a failed request', async () => {
    runService.getPatientErrorGroups.and.returnValues(throwError(() => new Error('boom')), of(page([typoGroup])));
    fixture = TestBed.createComponent(PatientErrorGroupsComponent);
    fixture.componentRef.setInput('runId', 7);
    fixture.componentRef.setInput('schemaRoot', schemaRoot);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(rows().length).toBe(0);
    const retry = fixture.nativeElement.querySelector('button.warning-btn') as HTMLButtonElement;
    expect(retry).not.toBeNull();

    retry.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(runService.getPatientErrorGroups).toHaveBeenCalledTimes(2);
    expect(rows().length).toBe(1);
    expect(fixture.nativeElement.querySelector('button.warning-btn')).toBeNull();
  });

  it('asks the server for the next page when the paginator moves on', async () => {
    await render(page([typoGroup], 60));

    (fixture.debugElement.query(By.css('button.mat-mdc-paginator-navigation-next')).nativeElement as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(runService.getPatientErrorGroups).toHaveBeenCalledWith(7, 1, 25, 'DESC');
  });
});
