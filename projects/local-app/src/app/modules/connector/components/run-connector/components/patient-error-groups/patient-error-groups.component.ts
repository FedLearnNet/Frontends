import {ChangeDetectionStrategy, Component, computed, inject, input, signal} from '@angular/core';
import {rxResource} from '@angular/core/rxjs-interop';
import {MatDialog} from '@angular/material/dialog';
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
import {MatPaginator, PageEvent} from '@angular/material/paginator';
import {MatSort, MatSortHeader, Sort} from '@angular/material/sort';
import {TranslatePipe} from '@ngx-translate/core';
import {ErrorCardComponent} from '@shared-lib/components/error-card/error-card.component';
import {SkeletonLoaderComponent} from '@shared-lib/components/skeleton-loader/skeleton-loader.component';
import {SchemaNodeDto, SchemaRootNodeDto} from '@local-app/cohort/dto/schema';
import {SchemaService} from '@local-app/cohort/services/schema.service';
import {
  openSchemaNodeDetailDialog
} from '@local-app/cohort/components/schema-node-detail-dialog/schema-node-detail-dialog.component';
import {ConnectorRunService} from '../../../../services/run.service';
import {PatientErrorGroupDTO} from '../../../../dto/patient-error';
import {ExpectedValueLabel, expectedValueLabel} from '../../../../helper/patient-error-helper';
import {
  PatientErrorGroupDialogComponent,
  PatientErrorGroupDialogData
} from '../patient-error-group-dialog/patient-error-group-dialog.component';

interface PatientErrorGroupRow {
  group: PatientErrorGroupDTO;
  node?: SchemaNodeDto;
  expected: ExpectedValueLabel | null;
}

@Component({
  selector: 'app-patient-error-groups',
  templateUrl: './patient-error-groups.component.html',
  styleUrl: './patient-error-groups.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatTable, MatSort, MatSortHeader, MatColumnDef, MatHeaderCellDef, MatHeaderCell, MatCellDef, MatCell,
    MatHeaderRowDef, MatHeaderRow, MatRowDef, MatRow, MatNoDataRow, MatPaginator, TranslatePipe, ErrorCardComponent,
    SkeletonLoaderComponent]
})
export class PatientErrorGroupsComponent {
  readonly runId = input.required<number>();
  readonly schemaRoot = input<SchemaRootNodeDto>();

  protected readonly pageSizeOptions = [10, 25, 50, 100];
  protected readonly displayedColumns = ['schemaNode', 'sourceColumns', 'givenValue', 'expected', 'message', 'affectedPatients'];

  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(25);
  protected readonly direction = signal<'ASC' | 'DESC'>('DESC');

  private readonly runService = inject(ConnectorRunService);
  private readonly schemaService = inject(SchemaService);
  private readonly dialog = inject(MatDialog);

  protected readonly groupsResource = rxResource({
    params: () => ({
      runId: this.runId(),
      page: this.pageIndex(),
      size: this.pageSize(),
      direction: this.direction(),
    }),
    stream: ({params}) => this.runService.getPatientErrorGroups(params.runId, params.page, params.size, params.direction),
  });

  private readonly nodeById = computed(() => {
    const root = this.schemaRoot();
    const nodes = root ? this.schemaService.flattenRootSchema(root) : [];
    return new Map(nodes.map(node => [node.id, node]));
  });

  protected readonly rows = computed<PatientErrorGroupRow[]>(() =>
    (this.groupsResource.value()?.results ?? []).map(group => {
      const node = group.schemaNodeId == null ? undefined : this.nodeById().get(group.schemaNodeId);
      return {group, node, expected: expectedValueLabel(group.errorKind, node?.dataType)};
    })
  );

  protected onSortChange(sort: Sort): void {
    this.direction.set(sort.direction === 'asc' ? 'ASC' : 'DESC');
    this.pageIndex.set(0);
  }

  protected onPageChange(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  protected openNode(node: SchemaNodeDto): void {
    openSchemaNodeDetailDialog(this.dialog, node);
  }

  protected openGroup(row: PatientErrorGroupRow): void {
    const data: PatientErrorGroupDialogData = {runId: this.runId(), group: row.group, node: row.node};
    this.dialog.open(PatientErrorGroupDialogComponent, {
      data,
      width: '900px',
      maxWidth: '95vw',
      autoFocus: false,
    });
  }
}
