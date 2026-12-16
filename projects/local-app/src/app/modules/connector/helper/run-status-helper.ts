import {StatusBadeType} from '@shared-lib/components/status-badge/status-badge.component';
import {ConnectorRunDTO} from '../dto/run';
import {ImportStatusEnum} from '../dto/connector.enum';

export interface RunStatusBadge {
  type: StatusBadeType;
  labelKey: string;
}

/**
 * "Finished with errors" is derived (ADR 0001): a FINISHED run with at least one patient error.
 * It is a display state only, the run status itself is unchanged.
 */
export function runStatusBadge(run?: Pick<ConnectorRunDTO, 'status' | 'patientErrorCount'>): RunStatusBadge {
  switch (run?.status) {
    case ImportStatusEnum.INIT:
      return {type: 'RUNNING', labelKey: 'CONNECTOR_RUN_STATUS.INIT'};
    case ImportStatusEnum.RUNNING:
      return {type: 'RUNNING', labelKey: 'CONNECTOR_RUN_STATUS.RUNNING'};
    case ImportStatusEnum.ERROR:
      return {type: 'FAILED', labelKey: 'CONNECTOR_RUN_STATUS.ERROR'};
    case ImportStatusEnum.FINISHED:
      return (run.patientErrorCount ?? 0) > 0
        ? {type: 'WARNING', labelKey: 'CONNECTOR_RUN_STATUS.FINISHED_WITH_ERRORS'}
        : {type: 'SUCCESS', labelKey: 'CONNECTOR_RUN_STATUS.FINISHED'};
    default:
      return {type: 'INIT', labelKey: 'CONNECTOR_RUN_STATUS.UNKNOWN'};
  }
}
