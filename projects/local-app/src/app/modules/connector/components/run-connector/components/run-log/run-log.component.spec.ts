import {ComponentFixture, TestBed} from '@angular/core/testing';
import {provideZonelessChangeDetection} from '@angular/core';
import {provideNoopAnimations} from '@angular/platform-browser/animations';
import {of} from 'rxjs';
import {TranslateModule} from '@ngx-translate/core';
import {RunConnectorLogComponent} from './run-log.component';
import {ConnectorRunService} from '../../../../services/run.service';
import {RunLogsType} from '../../../../enum/run-logs';
import {ConnectorRunLogRowDTO, ConnectorRunPatientLogDTO} from '../../../../dto/log';

describe('RunConnectorLogComponent', () => {
  let fixture: ComponentFixture<RunConnectorLogComponent>;
  let runService: jasmine.SpyObj<ConnectorRunService>;

  async function render(type: RunLogsType): Promise<void> {
    fixture = TestBed.createComponent(RunConnectorLogComponent);
    fixture.componentRef.setInput('type', type);
    fixture.componentRef.setInput('runId', 7);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function renderedRows(): HTMLElement[] {
    return Array.from(fixture.nativeElement.querySelectorAll('tr.mat-mdc-row'));
  }

  beforeEach(async () => {
    runService = jasmine.createSpyObj('ConnectorRunService', ['getErrorLogs', 'getRunErrorLogs']);

    await TestBed.configureTestingModule({
      imports: [RunConnectorLogComponent, TranslateModule.forRoot()],
      providers: [
        provideZonelessChangeDetection(),
        provideNoopAnimations(),
        {provide: ConnectorRunService, useValue: runService},
      ],
    }).compileComponents();
  });

  afterEach(() => {
    document.querySelectorAll('.cdk-overlay-container').forEach(c => (c.innerHTML = ''));
  });

  describe('Run Errors tab', () => {
    const logs = [
      {logType: 'TRANSFORM', message: 'a'},
      {logType: 'LOADING', message: 'b'},
      {logType: 'MAPPING', message: 'c'},
    ] as ConnectorRunPatientLogDTO[];

    beforeEach(() => runService.getRunErrorLogs.and.returnValue(of(logs)));

    it('offers exactly the backend log types in the type filter', async () => {
      await render(RunLogsType.RUN_ERROR);

      (fixture.nativeElement.querySelector('.filter-box mat-select') as HTMLElement).click();
      fixture.detectChanges();
      await fixture.whenStable();

      const options = Array.from(document.querySelectorAll('mat-option')).map(o => o.textContent!.trim());
      expect(options).toEqual(['Extracting', 'Transform', 'Mapping', 'Loading']);
    });

    it('shows exactly the rows of the selected log type', async () => {
      await render(RunLogsType.RUN_ERROR);
      expect(renderedRows().length).toBe(3);

      (fixture.nativeElement.querySelector('.filter-box mat-select') as HTMLElement).click();
      fixture.detectChanges();
      await fixture.whenStable();
      const transform = Array.from(document.querySelectorAll('mat-option'))
        .find(o => o.textContent!.trim() === 'Transform') as HTMLElement;
      transform.click();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();

      expect(renderedRows().length).toBe(1);
      expect(renderedRows()[0].textContent).toContain('TRANSFORM');
    });
  });

  describe('Run Logs tab', () => {
    it('shows INFO and WARNING messages by default', async () => {
      runService.getErrorLogs.and.returnValue(of([
        {severity: 'INFO', message: 'info message'},
        {severity: 'WARNING', message: 'warning message'},
        {severity: 'DEBUG', message: 'debug message'},
      ] as unknown as ConnectorRunLogRowDTO[]));

      await render(RunLogsType.ERROR);

      const texts = renderedRows().map(r => r.textContent!);
      expect(texts.length).toBe(2);
      expect(texts[0]).toContain('info message');
      expect(texts[1]).toContain('warning message');
    });
  });
});
