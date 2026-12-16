import {ComponentFixture, TestBed} from '@angular/core/testing';
import {MatDialog} from '@angular/material/dialog';
import {ActivatedRoute} from '@angular/router';
import {TranslateService} from '@ngx-translate/core';
import {NO_NETWORK_ACCESS} from '@shared-lib/modules/store/model/network-access';
import {of} from 'rxjs';
import {ViewConnectorComponent} from './view-connector.component';
import {ConnectorDTO} from '../../dto/connector';
import {ConnectorService} from '../../services/connector-crud.service';
import {ConnectorNetworkAccessService} from '../../services/connector-network-access.service';
import {ConnectorRunService} from '../../services/run.service';

describe('ViewConnectorComponent', () => {
  let fixture: ComponentFixture<ViewConnectorComponent>;
  let component: ViewConnectorComponent;
  let connectorService: jasmine.SpyObj<ConnectorService>;
  let runService: jasmine.SpyObj<ConnectorRunService>;
  let runDialogResult: boolean | undefined;

  beforeEach(() => {
    connectorService = jasmine.createSpyObj<ConnectorService>('ConnectorService', ['get', 'getAll']);
    connectorService.getAll.and.returnValue(of([]));
    runService = jasmine.createSpyObj<ConnectorRunService>('ConnectorRunService', ['getAllForConnector']);
    runService.getAllForConnector.and.returnValue(of([]));
    const networkAccess = jasmine.createSpyObj<ConnectorNetworkAccessService>('ConnectorNetworkAccessService', ['load']);
    networkAccess.load.and.returnValue(of(NO_NETWORK_ACCESS));

    TestBed.configureTestingModule({
      imports: [ViewConnectorComponent],
      providers: [
        {provide: ActivatedRoute, useValue: {data: of({connector: connector(1)})}},
        {provide: ConnectorService, useValue: connectorService},
        {provide: ConnectorRunService, useValue: runService},
        {provide: ConnectorNetworkAccessService, useValue: networkAccess},
        {provide: MatDialog, useValue: {open: () => ({afterClosed: () => of(runDialogResult)})}},
        {provide: TranslateService, useValue: {instant: (key: string) => key}},
      ],
    });
    // The page's own template is not what is being tested.
    TestBed.overrideComponent(ViewConnectorComponent, {set: {template: '', imports: []}});

    fixture = TestBed.createComponent(ViewConnectorComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('cohortResource', {
      hasValue: () => true,
      value: () => ({id: 6}),
      error: () => undefined,
    });
    fixture.detectChanges();
  });

  // The run dialog can change the connector behind the page's back: an upload replaces its file and
  // version, and delete after import removes the file. The page sends its own copy back on later edits.
  [true, undefined].forEach(result => {
    it(`reloads the connector and its runs after the run dialog closes with ${result}`, () => {
      runDialogResult = result;
      connectorService.get.and.returnValue(of(connector(7)));
      expect(runService.getAllForConnector).toHaveBeenCalledTimes(1);

      component.onRunClick();

      expect(connectorService.get).toHaveBeenCalledWith(3);
      expect(component.connector?.version).toBe(7);
      expect(runService.getAllForConnector).toHaveBeenCalledTimes(2);
    });
  });
});

function connector(version: number): ConnectorDTO {
  return {
    id: 3,
    version,
    name: 'Clinic import',
    cohortId: 6,
    schemaMapping: [],
    inputConfig: {mode: 'FILE', fileType: 'CSV', fileId: 11, fileExists: true},
  } as unknown as ConnectorDTO;
}
