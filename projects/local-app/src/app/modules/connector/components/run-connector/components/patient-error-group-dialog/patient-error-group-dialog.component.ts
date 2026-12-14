import {ChangeDetectionStrategy, Component, inject, linkedSignal, signal} from '@angular/core';
import {rxResource, toObservable, toSignal} from '@angular/core/rxjs-interop';
import {debounceTime, distinctUntilChanged, map} from 'rxjs';
import {MAT_DIALOG_DATA, MatDialog, MatDialogContent} from '@angular/material/dialog';
import {MatFormField, MatLabel} from '@angular/material/form-field';
import {MatInput} from '@angular/material/input';
import {MatPaginator, PageEvent} from '@angular/material/paginator';
import {
  MatCell,
  MatCellDef,
  MatColumnDef,
  MatHeaderCell,
  MatHeaderCellDef,
  MatHeaderRow,
  MatHeaderRowDef,
  MatNoDataRow,
  MatRow,
  MatRowDef,
  MatTable
} from '@angular/material/table';
import {TranslatePipe} from '@ngx-translate/core';
import {
  CloseableDialogTitleComponent
} from '@shared-lib/components/closeable-dialog-title/closeable-dialog-title.component';
import {KvComponent} from '@shared-lib/components/kv/kv.component';
import {TimeBadgeComponent} from '@shared-lib/components/time-badge/time-badge.component';
import {SkeletonLoaderComponent} from '@shared-lib/components/skeleton-loader/skeleton-loader.component';
import {ErrorCardComponent} from '@shared-lib/components/error-card/error-card.component';
import {SchemaNodeDto} from '@local-app/cohort/dto/schema';
import {
  openSchemaNodeDetailDialog
} from '@local-app/cohort/components/schema-node-detail-dialog/schema-node-detail-dialog.component';
import {ConnectorRunService} from '../../../../services/run.service';
import {PatientErrorGroupDTO} from '../../../../dto/patient-error';
import {expectedValueLabel} from '../../../../helper/patient-error-helper';

export interface PatientErrorGroupDialogData {
  runId: number;
  group: PatientErrorGroupDTO;
  node?: SchemaNodeDto;
}

@Component({
  selector: 'app-patient-error-group-dialog',
  templateUrl: './patient-error-group-dialog.component.html',
  styleUrl: './patient-error-group-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CloseableDialogTitleComponent, MatDialogContent, KvComponent, MatFormField, MatLabel, MatInput,
    MatPaginator, MatTable, MatColumnDef, MatHeaderCellDef, MatHeaderCell, MatCellDef, MatCell, MatHeaderRowDef,
    MatHeaderRow, MatRowDef, MatRow, MatNoDataRow, TranslatePipe, TimeBadgeComponent, SkeletonLoaderComponent,
    ErrorCardComponent]
})
export class PatientErrorGroupDialogComponent {
  protected readonly data = inject<PatientErrorGroupDialogData>(MAT_DIALOG_DATA);
  private readonly runService = inject(ConnectorRunService);
  private readonly dialog = inject(MatDialog);

  protected readonly displayedColumns = ['patientId', 'sourceColumn', 'givenValue', 'createdAt'];
  protected readonly pageSizeOptions = [10, 25, 50, 100];

  protected readonly expected = expectedValueLabel(this.data.group.errorKind, this.data.node?.dataType);

  protected readonly patientSearch = signal('');
  private readonly debouncedSearch = toSignal(
    toObservable(this.patientSearch).pipe(debounceTime(300), map(text => text.trim()), distinctUntilChanged()),
    {initialValue: ''}
  );
  // A new search starts on the first page again.
  protected readonly pageIndex = linkedSignal<string, number>({source: this.debouncedSearch, computation: () => 0});
  protected readonly pageSize = signal(25);

  protected readonly errorsResource = rxResource({
    params: () => ({page: this.pageIndex(), size: this.pageSize(), patient: this.debouncedSearch() || undefined}),
    stream: ({params}) => this.runService.getPatientErrorGroupErrors(
      this.data.runId, this.data.group.groupId, params.page, params.size, params.patient),
  });

  protected onSearch(event: Event): void {
    this.patientSearch.set((event.target as HTMLInputElement).value);
  }

  protected onPageChange(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  protected openNode(node: SchemaNodeDto): void {
    openSchemaNodeDetailDialog(this.dialog, node);
  }
}
