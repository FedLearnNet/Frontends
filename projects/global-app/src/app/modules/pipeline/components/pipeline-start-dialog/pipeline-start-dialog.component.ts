import {ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal} from '@angular/core';
import {rxResource} from '@angular/core/rxjs-interop';
import {MAT_DIALOG_DATA, MatDialogModule, MatDialogRef} from '@angular/material/dialog';
import {MatButtonModule} from '@angular/material/button';
import {MatFormFieldModule} from '@angular/material/form-field';
import {MatInputModule} from '@angular/material/input';
import {MatSelectModule} from '@angular/material/select';
import {MatProgressBar} from '@angular/material/progress-bar';
import {TranslatePipe} from '@ngx-translate/core';
import {
  CloseableDialogTitleComponent
} from '@shared-lib/components/closeable-dialog-title/closeable-dialog-title.component';
import {ModelService} from '../../../model-store/services/model.service';
import {PipelineRunMode} from '../../dto/pipeline';

export interface PipelineStartDialogData {
  runModes: PipelineRunMode[];
  runMode: PipelineRunMode;
  runModeLabels: Record<PipelineRunMode, string>;
  // set for model pipelines: the trained model the pipeline builds an image for
  modelId?: number;
}

export interface PipelineStartDialogResult {
  runMode: PipelineRunMode;
  // only set when the model's creator changed its name
  modelName?: string;
}

export const MODEL_NAME_MAX_LENGTH = 255;

@Component({
  selector: 'app-pipeline-start-dialog',
  imports: [
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatProgressBar,
    TranslatePipe,
    CloseableDialogTitleComponent,
  ],
  templateUrl: './pipeline-start-dialog.component.html',
  styleUrl: './pipeline-start-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PipelineStartDialogComponent {
  private readonly dialogRef: MatDialogRef<PipelineStartDialogComponent, PipelineStartDialogResult> = inject(MatDialogRef);
  private readonly modelService: ModelService = inject(ModelService);
  readonly data = inject<PipelineStartDialogData>(MAT_DIALOG_DATA);

  protected readonly maxLength = MODEL_NAME_MAX_LENGTH;

  readonly runMode = signal(this.data.runMode);

  readonly model = rxResource({
    params: () => this.data.modelId,
    stream: ({params: id}) => this.modelService.getModel(id),
  });

  readonly canRename = computed(() => !!this.model.value()?.createdByUser);
  readonly modelName = linkedSignal(() => this.model.value()?.name ?? '');

  readonly nameInvalid = computed(() => this.canRename()
    && (this.modelName().trim().length === 0 || this.modelName().length > this.maxLength));

  readonly canStart = computed(() => !this.model.isLoading() && !this.nameInvalid());

  start(): void {
    if (!this.canStart()) {
      return;
    }
    const name = this.modelName().trim();
    const renamed = this.canRename() && name !== this.model.value()?.name;
    this.dialogRef.close({
      runMode: this.runMode(),
      modelName: renamed ? name : undefined,
    });
  }
}
