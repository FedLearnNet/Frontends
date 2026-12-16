import {HttpErrorResponse} from '@angular/common/http';
import {NO_ERRORS_SCHEMA, Pipe, PipeTransform} from '@angular/core';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {FormsModule} from '@angular/forms';
import {MatCheckbox} from '@angular/material/checkbox';
import {MATERIAL_ANIMATIONS} from '@angular/material/core';
import {MAT_DIALOG_DATA, MatDialog, MatDialogRef} from '@angular/material/dialog';
import {MatSlideToggle} from '@angular/material/slide-toggle';
import {By} from '@angular/platform-browser';
import {Router} from '@angular/router';
import {TranslateService} from '@ngx-translate/core';
import {NO_NETWORK_ACCESS} from '@shared-lib/modules/store/model/network-access';
import {of, Subject, throwError} from 'rxjs';
import {ConnectorRunDialogComponent} from './run-dialog.component';
import {RunNewFileComponent} from '../run-new-file/run-new-file.component';
import {ConnectorDTO} from '../../../../dto/connector';
import {ConnectorFilesDetailDTO} from '../../../../dto/upload-info';
import {ConnectorRunDTO} from '../../../../dto/run';
import {ConnectorService} from '../../../../services/connector-crud.service';
import {ConnectorNetworkAccessService} from '../../../../services/connector-network-access.service';
import {ConnectorUploadService} from '../../../../services/connector-upload.service';
import {ConnectorRunService} from '../../../../services/run.service';

@Pipe({name: 'translate'})
class TranslateStubPipe implements PipeTransform {
  transform(key: string): string {
    return key;
  }
}

describe('ConnectorRunDialogComponent', () => {
  let fixture: ComponentFixture<ConnectorRunDialogComponent>;
  let component: ConnectorRunDialogComponent;
  let dialog: MatDialog;
  let connectorService: jasmine.SpyObj<ConnectorService>;
  let runService: jasmine.SpyObj<ConnectorRunService>;
  let uploadService: jasmine.SpyObj<ConnectorUploadService>;
  let dialogRef: jasmine.SpyObj<MatDialogRef<ConnectorRunDialogComponent>>;
  let givenConnector: ConnectorDTO;

  /** Opens the dialog the way the connector pages do, with a connector that says its file is present. */
  async function open(): Promise<void> {
    fixture = TestBed.createComponent(ConnectorRunDialogComponent);
    component = fixture.componentInstance;
    fixture.autoDetectChanges();
    await fixture.whenStable();
  }

  beforeEach(() => {
    givenConnector = connector({fileExists: true});
    connectorService = jasmine.createSpyObj<ConnectorService>('ConnectorService', ['get', 'patch']);
    connectorService.get.and.returnValue(of(connector({fileExists: true})));
    runService = jasmine.createSpyObj<ConnectorRunService>('ConnectorRunService',
      ['runConnector', 'findUnmappedRequiredFields']);
    runService.findUnmappedRequiredFields.and.returnValue([]);
    uploadService = jasmine.createSpyObj<ConnectorUploadService>('ConnectorUploadService', ['getFileDetail']);
    uploadService.getFileDetail.and.returnValue(of(fileDetail(true)));
    dialogRef = jasmine.createSpyObj<MatDialogRef<ConnectorRunDialogComponent>>('MatDialogRef', ['close']);
    const networkAccess = jasmine.createSpyObj<ConnectorNetworkAccessService>('ConnectorNetworkAccessService', ['load']);
    networkAccess.load.and.returnValue(of(NO_NETWORK_ACCESS));

    TestBed.configureTestingModule({
      imports: [ConnectorRunDialogComponent],
      providers: [
        {provide: MAT_DIALOG_DATA, useValue: {cohort: {id: 6, schemaRoot: undefined}, connector: givenConnector}},
        {provide: MatDialogRef, useValue: dialogRef},
        {provide: ConnectorService, useValue: connectorService},
        {provide: ConnectorRunService, useValue: runService},
        {provide: ConnectorUploadService, useValue: uploadService},
        {provide: ConnectorNetworkAccessService, useValue: networkAccess},
        {provide: Router, useValue: {navigate: jasmine.createSpy('navigate')}},
        {provide: TranslateService, useValue: {instant: (key: string) => key}},
        // A closing dialog stays open until its exit animation ends; without animations it ends at once.
        {provide: MATERIAL_ANIMATIONS, useValue: {animationsDisabled: true}},
      ],
    });
    // RunNewFileComponent stays real, so the "file missing" question can be observed through MatDialog.
    TestBed.overrideComponent(ConnectorRunDialogComponent, {
      set: {imports: [RunNewFileComponent, TranslateStubPipe], schemas: [NO_ERRORS_SCHEMA]},
    });
    TestBed.overrideComponent(RunNewFileComponent, {
      set: {imports: [TranslateStubPipe, FormsModule, MatCheckbox, MatSlideToggle], schemas: [NO_ERRORS_SCHEMA]},
    });
    dialog = TestBed.inject(MatDialog);
  });

  afterEach(() => dialog.closeAll());

  it('loads the connector from the backend and asks for a file that is gone', async () => {
    connectorService.get.and.returnValue(of(connector({fileExists: false})));

    await open();

    expect(connectorService.get).toHaveBeenCalledWith(3);
    expect(dialog.openDialogs.length).toBe(1);
    expect(component.valid()).toBeFalse();
  });

  it('a connector whose file exists can run without a question', async () => {
    await open();

    expect(dialog.openDialogs.length).toBe(0);
    expect(component.valid()).toBeTrue();
  });

  it('a file the detail reports as gone counts as missing', async () => {
    uploadService.getFileDetail.and.returnValue(of(fileDetail(false)));

    await open();

    expect(dialog.openDialogs.length).toBe(1);
    expect(component.valid()).toBeFalse();
  });

  it('leaves the connector it was given untouched', async () => {
    const snapshot = structuredClone(givenConnector);

    await open();

    expect(givenConnector).toEqual(snapshot);
  });

  it("the delete-after-import setting starts with the connector's value", async () => {
    connectorService.get.and.returnValue(of(connector({fileExists: true, deleteUnneededFileAfterSuccess: true})));

    await open();

    expect(component.deleteAfterImport()).toBeTrue();
  });

  it('the delete-after-import setting starts off when the connector does not have it', async () => {
    await open();

    expect(component.deleteAfterImport()).toBeFalse();
  });

  it('shows no missing-mappings card before the connector has loaded', async () => {
    const loading = new Subject<ConnectorDTO>();
    connectorService.get.and.returnValue(loading);
    runService.findUnmappedRequiredFields.and.returnValue(['Age']);

    await open();

    expect(fixture.nativeElement.querySelector('mat-card')).toBeNull();
    expect(component.hasUnmappedRequiredFields()).toBeFalse();

    loading.next(connector({fileExists: true}));
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('mat-card')).not.toBeNull();
  });

  describe('Run and Cancel', () => {
    beforeEach(() => {
      runService.runConnector.and.returnValue(of({} as ConnectorRunDTO));
      connectorService.patch.and.callFake(saved => of(saved));
    });

    it('saves a changed setting on the latest connector before the run starts', async () => {
      // An upload in the dialog has changed the file and the version since the connector was loaded.
      connectorService.get.and.returnValues(
        of(connector({fileExists: true})),
        of({...connector({fileExists: true, fileId: 12}), version: 7}),
      );
      await open();

      component.deleteAfterImport.set(true);
      component.onRunClick();

      expect(connectorService.patch).toHaveBeenCalledTimes(1);
      const saved = connectorService.patch.calls.mostRecent().args[0];
      expect(saved.version).toBe(7);
      expect(saved.name).toBe('Clinic import');
      expect((saved.inputConfig as {fileId: number}).fileId).toBe(12);
      expect((saved.inputConfig as {deleteUnneededFileAfterSuccess: boolean}).deleteUnneededFileAfterSuccess).toBeTrue();
      expect(connectorService.patch).toHaveBeenCalledBefore(runService.runConnector);
      expect(runService.runConnector).toHaveBeenCalledOnceWith(3, false, false);
      expect(dialogRef.close).toHaveBeenCalledWith(true);
    });

    it('the toggle in the rendered dialog shows the saved value, and flipping it is saved on Run', async () => {
      connectorService.get.and.returnValue(
        of(connector({fileExists: true, deleteUnneededFileAfterSuccess: true})));
      await open();
      fixture.debugElement.query(By.directive(RunNewFileComponent)).componentInstance.newFile.set(true);
      fixture.detectChanges();
      await fixture.whenStable();

      const toggle: HTMLElement = fixture.nativeElement.querySelector('mat-slide-toggle');
      expect(toggle).not.toBeNull();
      expect(toggle.querySelector('button')!.getAttribute('aria-checked')).toBe('true');

      toggle.querySelector('button')!.click();
      await fixture.whenStable();

      expect(component.deleteAfterImport()).toBeFalse();

      component.onRunClick();

      expect(connectorService.patch).toHaveBeenCalledTimes(1);
      const saved = connectorService.patch.calls.mostRecent().args[0];
      expect((saved.inputConfig as {deleteUnneededFileAfterSuccess: boolean}).deleteUnneededFileAfterSuccess).toBeFalse();
      expect(connectorService.patch).toHaveBeenCalledBefore(runService.runConnector);
    });

    it('does not save an unchanged setting', async () => {
      await open();

      component.onRunClick();

      expect(connectorService.patch).not.toHaveBeenCalled();
      expect(runService.runConnector).toHaveBeenCalledTimes(1);
    });

    it('cancel saves nothing and starts nothing', async () => {
      await open();

      component.deleteAfterImport.set(true);
      component.onNoClick();

      expect(connectorService.patch).not.toHaveBeenCalled();
      expect(runService.runConnector).not.toHaveBeenCalled();
      expect(dialogRef.close).toHaveBeenCalledWith();
    });

    it('a refused run start reloads the connector and asks for the missing file', async () => {
      spyOn(console, 'error');
      connectorService.get.and.returnValues(
        of(connector({fileExists: true})),
        of(connector({fileExists: false})),
      );
      runService.runConnector.and.returnValue(throwError(() => new HttpErrorResponse({status: 409})));
      await open();
      expect(dialog.openDialogs.length).toBe(0);

      component.onRunClick();
      await fixture.whenStable();

      expect(connectorService.get).toHaveBeenCalledTimes(2);
      expect(dialog.openDialogs.length).toBe(1);
      expect(component.valid()).toBeFalse();
      expect(dialogRef.close).not.toHaveBeenCalled();
      expect(component.runInProgress()).toBeFalse();
    });

    it('does not close a dialog that is already gone when a started run answers', async () => {
      const answer = new Subject<ConnectorRunDTO>();
      runService.runConnector.and.returnValue(answer);
      await open();

      component.onRunClick();
      fixture.destroy();
      answer.next({} as ConnectorRunDTO);

      expect(dialogRef.close).not.toHaveBeenCalled();
    });

    it('a failed save starts no run and keeps the dialog open', async () => {
      spyOn(console, 'error');
      connectorService.patch.and.returnValue(throwError(() => new Error('save failed')));
      await open();

      component.deleteAfterImport.set(true);
      component.onRunClick();

      expect(runService.runConnector).not.toHaveBeenCalled();
      expect(dialogRef.close).not.toHaveBeenCalled();
      expect(component.runInProgress()).toBeFalse();
    });
  });
});

function connector(inputConfig: Record<string, unknown>): ConnectorDTO {
  return {
    id: 3,
    version: 1,
    name: 'Clinic import',
    cohortId: 6,
    schemaMapping: [],
    inputConfig: {mode: 'FILE', fileType: 'CSV', fileId: 11, ...inputConfig},
  } as unknown as ConnectorDTO;
}

function fileDetail(fileExists: boolean): ConnectorFilesDetailDTO {
  return {
    id: 11,
    fileName: 'clinic.csv',
    fileExists,
    uploadSettings: {fileType: 'CSV', delimiter: ',', hasHeader: true},
    uploadInfo: [{sheet: '0', json: '[]', columns: ['Age'], renamedColumns: ['Age'], deletedColumns: [false]}],
  } as unknown as ConnectorFilesDetailDTO;
}
