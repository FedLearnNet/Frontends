import {ComponentFixture, TestBed} from '@angular/core/testing';
import {signal} from '@angular/core';
import {MatSnackBar} from '@angular/material/snack-bar';
import {TranslateService} from '@ngx-translate/core';
import {Store} from '@ngrx/store';
import {Subject, throwError} from 'rxjs';
import {FileService} from '@shared-lib/modules/files/store/file.service';
import {UploadFileProgress} from '@shared-lib/modules/files/dto/file';
import {ToolConfigDataType} from '@shared-lib/modules/app-execution/dto/config';
import {selectSelectedApp, selectStoreError, selectStoreLoading} from '@shared-lib/modules/store/store/store.selectors';
import {InputAppBasedComponent} from './input-app-based.component';

describe('InputAppBasedComponent', () => {
  let component: InputAppBasedComponent;
  let fixture: ComponentFixture<InputAppBasedComponent>;
  let upload$: Subject<UploadFileProgress>;
  let fileServiceSpy: jasmine.SpyObj<FileService>;
  let selectedAppSignal: ReturnType<typeof signal<any>>;

  beforeEach(async () => {
    upload$ = new Subject<UploadFileProgress>();
    fileServiceSpy = jasmine.createSpyObj<FileService>('FileService', ['upload']);
    fileServiceSpy.upload.and.returnValue(upload$.asObservable());

    selectedAppSignal = signal({
      name: 'Sample Extractor',
      imageName: 'tool-sample-extractor:0.1.0',
      latestVersionId: 10,
      appConfig: {
        hyperparams: [],
        input: [
          {name: 'input_archive', variableName: 'input_archive', type: ToolConfigDataType.PATH, required: true},
          {name: 'second_input', variableName: 'second_input', type: ToolConfigDataType.PATH, required: true},
        ],
        output: [],
      },
    });

    const storeStub = {
      dispatch: jasmine.createSpy('dispatch'),
      selectSignal: (selector: unknown) => {
        if (selector === selectSelectedApp) return selectedAppSignal;
        if (selector === selectStoreLoading) return signal(false);
        if (selector === selectStoreError) return signal(null);
        return signal(null);
      },
    };

    const translateStub = {
      instant: (key: string) => key,
    };

    await TestBed.configureTestingModule({
      imports: [InputAppBasedComponent],
      providers: [
        {provide: Store, useValue: storeStub},
        {provide: FileService, useValue: fileServiceSpy},
        {provide: MatSnackBar, useValue: jasmine.createSpyObj('MatSnackBar', ['open'])},
        {provide: TranslateService, useValue: translateStub},
      ],
    })
      .overrideComponent(InputAppBasedComponent, {set: {template: ''}})
      .compileComponents();

    fixture = TestBed.createComponent(InputAppBasedComponent);
    fixture.componentRef.setInput('config', {
      cohortId: 1,
      inputConfig: {mode: 'APP', hyperParams: {}, inputData: {}, appImage: '', appVersionId: 10, appTitle: ''},
    } as any);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('uploads via FileService, gates isValid while in flight, and recomputes required validity', () => {
    const file = new File(['zip'], 'input.zip', {type: 'application/zip'});
    component.changeInput({input_archive: file});

    expect(fileServiceSpy.upload).toHaveBeenCalledWith(file);
    expect(component.isValid).toBeFalse();

    // First upload completes, but second_input is still required and missing -> isValid must stay false.
    upload$.next({progress: 100, inProgress: false, result: {id: 42} as any});
    upload$.complete();

    expect(component.inputs['input_archive']).toBe(42);
    expect(component.isValid).toBeFalse();

    // Once the second required input also resolves, isValid becomes true.
    const second$ = new Subject<UploadFileProgress>();
    fileServiceSpy.upload.and.returnValue(second$.asObservable());
    component.changeInput({input_archive: 42, second_input: new File(['b'], 'b.xlsx')});
    expect(component.isValid).toBeFalse();

    second$.next({progress: 100, inProgress: false, result: {id: 43} as any});
    second$.complete();
    expect(component.inputs['second_input']).toBe(43);
    expect(component.isValid).toBeTrue();
  });

  it('clears the File entry and keeps isValid false when upload fails', () => {
    fileServiceSpy.upload.and.returnValue(throwError(() => new Error('upload failed')));
    component.changeInput({input_archive: new File(['x'], 'broken.zip')});

    expect(component.inputs['input_archive']).toBeUndefined();
    expect(component.isValid).toBeFalse();
  });
});
