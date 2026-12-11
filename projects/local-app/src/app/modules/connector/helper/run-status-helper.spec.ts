import {runStatusBadge} from './run-status-helper';
import {ImportStatusEnum} from '../dto/connector.enum';

describe('runStatusBadge', () => {
  it('shows an unknown INIT badge when there is no run', () => {
    expect(runStatusBadge(undefined)).toEqual({type: 'INIT', labelKey: 'CONNECTOR_RUN_STATUS.UNKNOWN'});
  });

  it('shows an unknown INIT badge when the run has no status', () => {
    expect(runStatusBadge({})).toEqual({type: 'INIT', labelKey: 'CONNECTOR_RUN_STATUS.UNKNOWN'});
  });

  it('shows INIT as a running badge', () => {
    expect(runStatusBadge({status: ImportStatusEnum.INIT})).toEqual({type: 'RUNNING', labelKey: 'CONNECTOR_RUN_STATUS.INIT'});
  });

  it('shows RUNNING as a running badge', () => {
    expect(runStatusBadge({status: ImportStatusEnum.RUNNING, patientErrorCount: 2}))
      .toEqual({type: 'RUNNING', labelKey: 'CONNECTOR_RUN_STATUS.RUNNING'});
  });

  it('shows FINISHED without patient errors as green Finished', () => {
    expect(runStatusBadge({status: ImportStatusEnum.FINISHED, patientErrorCount: 0}))
      .toEqual({type: 'SUCCESS', labelKey: 'CONNECTOR_RUN_STATUS.FINISHED'});
  });

  it('shows FINISHED with a missing count as green Finished', () => {
    expect(runStatusBadge({status: ImportStatusEnum.FINISHED}))
      .toEqual({type: 'SUCCESS', labelKey: 'CONNECTOR_RUN_STATUS.FINISHED'});
  });

  it('shows FINISHED with patient errors as the amber Finished with errors badge', () => {
    expect(runStatusBadge({status: ImportStatusEnum.FINISHED, patientErrorCount: 1}))
      .toEqual({type: 'WARNING', labelKey: 'CONNECTOR_RUN_STATUS.FINISHED_WITH_ERRORS'});
  });

  it('shows ERROR as failed, whatever the patient error count', () => {
    expect(runStatusBadge({status: ImportStatusEnum.ERROR}))
      .toEqual({type: 'FAILED', labelKey: 'CONNECTOR_RUN_STATUS.ERROR'});
    expect(runStatusBadge({status: ImportStatusEnum.ERROR, patientErrorCount: 5}))
      .toEqual({type: 'FAILED', labelKey: 'CONNECTOR_RUN_STATUS.ERROR'});
  });
});
