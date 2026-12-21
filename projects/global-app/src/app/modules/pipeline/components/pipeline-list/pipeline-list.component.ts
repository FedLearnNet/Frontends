import {ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal} from '@angular/core';
import {selectAllPipelines, selectLoading} from "../../service/pipeline.selectors";
import {toSignal} from "@angular/core/rxjs-interop";
import {createPipeline, loadPipelines} from "../../service/pipeline.actions";
import {PipelineCreateDTO, PipelineDTO, PipelineRunMode, pipelineRunModeLabels, PipelineStatus, PipelineType} from "../../dto/pipeline";
import {MatDialog, MatDialogModule} from "@angular/material/dialog";
import {Store} from "@ngrx/store";
import {MatChipsModule} from "@angular/material/chips";
import {MatFormFieldModule} from "@angular/material/form-field";
import {MatInputModule} from "@angular/material/input";
import {MatSelectModule} from "@angular/material/select";
import {MatButtonModule} from "@angular/material/button";
import {MatMenuModule} from "@angular/material/menu";
import {DatePipe} from "@angular/common";
import {PipelineDetailDialogComponent} from "../pipeline-detail-dialog/pipeline-detail-dialog.component";
import {
  PipelineStartDialogComponent,
  PipelineStartDialogData,
  PipelineStartDialogResult
} from "../pipeline-start-dialog/pipeline-start-dialog.component";
import {StatusBadgeComponent} from "@shared-lib/components/status-badge/status-badge.component";
import {pipelineStatusToBadgeStatus} from "@shared-lib/utils/badge-status.helper";
import {SseRefreshBtnComponent} from "@shared-lib/components/sse-refresh-btn/sse-refresh-btn.component";
import {BtnComponent} from "@shared-lib/components/btn/btn.component";

@Component({
  selector: 'app-pipeline-list',
  imports: [MatButtonModule,
    MatChipsModule, MatFormFieldModule,
    MatInputModule, MatSelectModule, MatMenuModule, MatDialogModule, DatePipe, StatusBadgeComponent, SseRefreshBtnComponent, BtnComponent],
  templateUrl: './pipeline-list.component.html',
  styleUrl: './pipeline-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PipelineListComponent implements OnInit {
  private readonly store: Store = inject(Store);
  private readonly dialog: MatDialog = inject(MatDialog);

  modelSubId = input<number | undefined>();
  // the trained model of modelSubId; lets its creator rename it when starting a pipeline
  modelId = input<number | undefined>();
  appVersionId = input<number | undefined>();
  appId = input<number | undefined>();

  readonly pipelines = toSignal(this.store.select(selectAllPipelines));
  readonly loading = toSignal(this.store.select(selectLoading));

  statusFilter = signal<'ALL' | PipelineStatus>('ALL');
  typeFilter = signal<'ALL' | PipelineType>('ALL');
  runMode = signal(PipelineRunMode.BUILD_ONLY);

  // A rescan needs an image from an earlier successful build
  hasImage = computed(() => (this.pipelines() ?? []).some(p =>
    p.pipelineStatus === PipelineStatus.SUCCESS
    && p.runMode !== PipelineRunMode.SCAN_ONLY
    && (this.modelSubId() ? p.modelSubId === this.modelSubId() : p.appVersionId === this.appVersionId())
  ));

  runModes = computed(() => [
    PipelineRunMode.BUILD_ONLY,
    ...(this.modelSubId() ? [PipelineRunMode.LOCAL_BUILD] : []),
    ...(this.hasImage() ? [PipelineRunMode.SCAN_ONLY] : []),
  ]);

  filtered = computed(() => {
    if (!this.pipelines() || this.pipelines()?.length === 0) {
      return [];
    }
    const status = this.statusFilter();
    const type = this.typeFilter();
    return this.pipelines()!.filter(p =>
      (status === 'ALL' || p.pipelineStatus === status) &&
      (type === 'ALL' || p.pipelineType === type)
    );
  })

  showFilter = computed(() => {
    return !(!!this.modelSubId() || !!this.appVersionId() || !!this.appId());
  });

  canCreate = computed(() => {
    return (!!this.modelSubId() || !!this.appVersionId());
  })

  ngOnInit() {
    if (this.appId() && this.appVersionId()) {
      this.store.dispatch(loadPipelines({
        modelSubId: this.modelSubId(),
        appId: this.appId()
      }));
    } else {
      this.store.dispatch(loadPipelines({
        modelSubId: this.modelSubId(),
        appVersionId: this.appVersionId(),
        appId: this.appId()
      }));
    }
  }

  public create() {
    if (!this.canCreate()) {
      return;
    }
    if (this.modelSubId() && this.appVersionId()) {
      console.warn("Both are set, cannot decide on which foundation a pipeline should be created");
    }
    const pipelineType = this.modelSubId() ? PipelineType.MODEL : PipelineType.APP;
    if (!this.runModes().includes(this.runMode())) {
      this.runMode.set(PipelineRunMode.BUILD_ONLY);
    }
    const dialogRef = this.dialog.open<PipelineStartDialogComponent, PipelineStartDialogData, PipelineStartDialogResult>(
      PipelineStartDialogComponent, {
        width: '560px',
        autoFocus: false,
        data: {
          runModes: this.runModes(),
          runMode: this.runMode(),
          runModeLabels: this.runModeOptionLabels,
          modelId: pipelineType === PipelineType.MODEL ? this.modelId() : undefined,
        },
      });

    dialogRef.afterClosed().subscribe((result) => {
      if (!result) return;
      this.runMode.set(result.runMode);
      const toCreate: PipelineCreateDTO = {
        pipelineType: pipelineType,
        runMode: result.runMode,
        modelSubId: this.modelSubId(),
        appVersionId: this.appVersionId(),
        modelName: result.modelName,
        autoStart: true
      };
      this.store.dispatch(createPipeline({request: toCreate}));
    });
  }

  openDetail(p: PipelineDTO) {
    this.dialog.open(PipelineDetailDialogComponent, {
      height: '80vh',
      width: '90vw',
      maxWidth: '90vw',
      autoFocus: false,
      data: p,
    });
  }

  protected readonly PipelineStatus = PipelineStatus;
  protected readonly PipelineType = PipelineType;
  protected readonly PipelineRunMode = PipelineRunMode;
  protected readonly pipelineRunModeLabels = pipelineRunModeLabels;
  protected readonly runModeOptionLabels: Record<PipelineRunMode, string> = {
    ...pipelineRunModeLabels,
    [PipelineRunMode.LOCAL_BUILD]: 'Local build from uploaded files',
  };
  protected readonly pipelineStatusToBadgeStatus = pipelineStatusToBadgeStatus;
}

