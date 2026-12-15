import { Component, computed, DestroyRef, inject, OnInit, signal, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle
} from "@angular/material/dialog";
import { ConnectorDTO, ConnectorInputConfigDTO } from "../../../../dto/connector";
import {ConnectorRunService} from "../../../../services/run.service";
import {ConnectorService} from "../../../../services/connector-crud.service";
import {configToConnectorDTO, connectorDTOToConfig} from "../../../../models/connector-config";
import {MatDivider} from '@angular/material/divider';
import {FormsModule} from '@angular/forms';
import {MatCheckbox} from '@angular/material/checkbox';
import {RunNewFileComponent} from '../run-new-file/run-new-file.component';
import {MatButton} from '@angular/material/button';
import {TranslatePipe} from '@ngx-translate/core';
import {setMissingFileInfo} from '@shared-lib/utils';
import {catchError, map, Observable, of, switchMap, take, throwError} from 'rxjs';
import {ConnectorUploadService} from '../../../../services/connector-upload.service';
import {FileParsingSettingsDTO} from '../../../../dto/upload-info';
import {CohortDetailDto} from '@local-app/cohort/models';
import {MatCardModule} from '@angular/material/card';
import {Router} from '@angular/router';
import {MAPPING_PREVIEW_FRAGMENT} from '../../../../constansts/mapping.constants';
import {withUniquePatientIdNode} from '@local-app/utils/constants/unique-patient-id-node';
import {connectorFilesDetailToFileInfo, isFileUploadSettings} from "../../../../helper/connector-config-helper";
import {ConnectorMappingConfig} from "../../../../models/connector-model";
import {BtnComponent} from "@shared-lib/components/btn/btn.component";
import {NetworkAccessWarningComponent} from "@shared-lib/components/network-access-warning/network-access-warning.component";
import {NetworkAccess, NO_NETWORK_ACCESS} from "@shared-lib/modules/store/model/network-access";
import {ConnectorNetworkAccessService} from "../../../../services/connector-network-access.service";

@Component({
  selector: 'app-run-dialog',
  templateUrl: './run-dialog.component.html',
  styleUrl: './run-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    MatDialogTitle,
    MatDivider,
    MatDialogContent,
    FormsModule,
    MatCheckbox,
    RunNewFileComponent,
    MatDialogActions,
    MatButton,
    TranslatePipe,
    MatCardModule,
    BtnComponent,
    NetworkAccessWarningComponent,
  ]
})
export class ConnectorRunDialogComponent implements OnInit {
  dryRun = signal<boolean>(false);
  deleteExistingPatients = signal<boolean>(false);
  uploadInProgress = signal<boolean>(false);
  runInProgress = signal<boolean>(false);
  connector = signal<ConnectorDTO>({} as ConnectorDTO);
  cohort = signal<CohortDetailDto>({} as CohortDetailDto);
  networkAccess = signal<NetworkAccess>(NO_NETWORK_ACCESS);
  readonly deleteAfterImport = signal(false);

  private readonly router = inject(Router);
  private readonly uploadService = inject(ConnectorUploadService);
  private readonly connectorRunService = inject(ConnectorRunService);
  private readonly connectorService = inject(ConnectorService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly networkAccessService = inject(ConnectorNetworkAccessService);

  public readonly dialogRef = inject(MatDialogRef<ConnectorRunDialogComponent, boolean>);
  public readonly data = inject<{ cohort: CohortDetailDto; connector: ConnectorDTO }>(MAT_DIALOG_DATA);

  readonly unmappedRequiredFields = computed(() =>
    this.connectorRunService.findUnmappedRequiredFields(
      this.cohort()?.schemaRoot,
      this.connector()?.schemaMapping as ConnectorMappingConfig[] | undefined
    )
  );

  readonly connectorLoaded = computed(() => this.connector().id !== undefined);

  private readonly fileInputConfig = computed(() => {
    const inputConfig = this.connector().inputConfig;
    return inputConfig && isFileUploadSettings(inputConfig) ? inputConfig : undefined;
  });

  readonly isFileConnector = computed(() => this.fileInputConfig() !== undefined);

  /** An absent value means off, as in the backend (FileUploadSettingsDTO), not the wizard's default. */
  private readonly savedDeleteAfterImport = computed(
    () => this.fileInputConfig()?.deleteUnneededFileAfterSuccess === true
  );

  readonly hasUnmappedRequiredFields = computed(
    () => this.connectorLoaded() && this.unmappedRequiredFields().length > 0
  );

  fileExist = signal<boolean>(false);
  fileSettings = signal<FileParsingSettingsDTO | undefined>(undefined);
  readonly valid = computed(() => {
    if (this.hasUnmappedRequiredFields() || this.uploadInProgress()) {
      return false;
    }
    return this.fileExist();
  }
  );

  ngOnInit(): void {
    this.cohort.set(withUniquePatientIdNode(this.data.cohort));
    this.networkAccessService.load(this.data.connector)
      .pipe(take(1))
      .subscribe(access => this.networkAccess.set(access));

    this.loadConnector();
  }

  onDeleteExistingChanged(checked: boolean) {
    this.deleteExistingPatients.set(checked);

    if (checked) {
      this.dryRun.set(false);
    }
  }

  onDryRunChanged(checked: boolean) {
    this.dryRun.set(checked);

    if (checked) {
      this.deleteExistingPatients.set(false);
    }
  }

  onNoClick(): void {
    this.dialogRef.close();
  }

  onRunClick(): void {
    if (!this.valid() || this.runInProgress()) {
      return;
    }
    this.runInProgress.set(true);
    const connectorId = this.connector().id!;
    const saveSetting$: Observable<ConnectorDTO | null> = this.deleteAfterImport() === this.savedDeleteAfterImport()
      ? of(null)
      : this.saveDeleteAfterImport(connectorId, this.deleteAfterImport());
    saveSetting$
      .pipe(
        switchMap(() => this.connectorRunService
          .runConnector(connectorId, this.deleteExistingPatients(), this.dryRun())
          .pipe(catchError(err => {
            // Whatever refused the start, only the backend knows whether the source file is still there.
            this.loadConnector();
            return throwError(() => err);
          }))),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.dialogRef.close(true)
        },
        error: (err) => {
          this.runInProgress.set(false);
          console.error(err);
        },
      });
  }

  goToMapping(): void {
    this.dialogRef.close();

    this.router.navigate(
      ['cohort', this.cohort().id, 'connector', 'edit', this.connector().id],
      { fragment: MAPPING_PREVIEW_FRAGMENT }
    );
  }

  handleUploadSuccess(fileId: number): void {
    if (!fileId) {
      return;
    }

    this.fileExist.set(true);

    this.connector.set({
      ...this.connector(),
      inputConfig: {
        ...this.connector().inputConfig,
        fileId: fileId,
        fileExists: true,
      } as ConnectorInputConfigDTO,
    });
  }

  handleUploadState(uploading: boolean): void {
    this.uploadInProgress.set(uploading);
    if (uploading) {
      // Once replacement starts, only the completed HTTP response makes the
      // selected file runnable; 100% merely means all bytes reached the server.
      this.fileExist.set(false);
    }
  }


  /**
   * The backend replaces the whole connector on PATCH and checks its version, and an upload in this dialog
   * has changed both the version and the file since the connector was loaded. So the latest connector is
   * fetched and sent back in full with only the setting changed.
   */
  private saveDeleteAfterImport(connectorId: number, value: boolean): Observable<ConnectorDTO> {
    return this.connectorService.get(connectorId).pipe(
      map(connectorDTOToConfig),
      switchMap(latest => this.connectorService.patch(configToConnectorDTO({
        ...latest,
        inputConfig: {...latest.inputConfig, deleteUnneededFileAfterSuccess: value} as ConnectorInputConfigDTO,
      }))),
    );
  }

  /** The page that opened the dialog may hold a connector from before the last run, so ask the backend. */
  private loadConnector(): void {
    this.connectorService.get(this.data.connector.id)
      .pipe(map(connectorDTOToConfig), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: connector => this.applyConnector(connector),
        error: () => {
          if (!this.connectorLoaded()) {
            this.dialogRef.close();
          }
        },
      });
  }

  private applyConnector(connector: ConnectorDTO): void {
    this.connector.set(connector);
    this.deleteAfterImport.set(this.savedDeleteAfterImport());
    if (this.isFileConnector()) {
      this.fileExist.set(false);
      this.loadFileDetail();
    } else {
      this.fileExist.set(true);
    }
  }

  /** Setting `inputConfig.fileExists` is what makes the run-new-file component ask for a new file. */
  private markSourceFileMissing(): void {
    const current = this.connector();
    this.fileExist.set(false);
    this.connector.set({
      ...setMissingFileInfo(current),
      inputConfig: {...current.inputConfig, fileExists: false} as ConnectorInputConfigDTO,
    });
  }

  private loadFileDetail(): void {
    const inputConfig = this.fileInputConfig();
    if (!inputConfig) {
      return;
    }
    const fileId = inputConfig.fileId;

    if (!fileId) {
      this.markSourceFileMissing();
      return;
    }

    const wasReportedPresent = inputConfig.fileExists === true;
    this.uploadService
      .getFileDetail(this.connector().cohortId!, fileId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (fileInfoDetail) => {
          this.fileSettings.set(fileInfoDetail.uploadSettings);
          if (!wasReportedPresent) {
            return;
          }
          if (fileInfoDetail.fileExists === false) {
            this.markSourceFileMissing();
            return;
          }
          const fileInfo = connectorFilesDetailToFileInfo(fileInfoDetail);
          this.connector.update(current => ({
            ...current,
            fileInfo: {...current.fileInfo, ...fileInfo},
          }));
          this.fileExist.set(true);
        },
        error: () => {
          if (wasReportedPresent) {
            this.markSourceFileMissing();
          }
        }
      });
  }
}
