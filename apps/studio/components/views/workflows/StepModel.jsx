'use client';
import React, { useMemo } from 'react';
import { ModelPicker, modelOptionsUrl, splitRef, useApi } from '@/components/kit';
import { DEFAULT_BACKUP, choiceOf } from '@/lib/agents';
import { needsOfStep, stepName } from './model';

const OWN = 'agent/own'; const USUAL = 'agent/backup';
/** Model or backup of one step. On top stands what the agent itself uses; choosing that clears the step's own choice. */
export default function StepModel({ step, agent, connections, backup, onChange }) {
  const { data } = useApi(modelOptionsUrl(needsOfStep(step)));
  const own = choiceOf({ agent, connections, options: data }); const now = choiceOf({ modelRef: step.modelRef, backupRef: step.backupRef, agent, connections, options: data });
  const usual = splitRef(agent?.backupRef && agent.backupRef !== 'none' ? agent.backupRef : DEFAULT_BACKUP).connection;
  const extra = backup ? { ref: USUAL, on: usual, name: own.back.name, hint: 'The usual backup' } : { ref: OWN, on: own.first.connection, name: own.first.name, hint: 'The agent’s own choice' };
  const useless = backup && now.none; // the usual backup is the same model here, so it is not offered
  const options = useMemo(() => data?.map((g) => (g.connection.id !== extra.on || useless ? g : { ...g, models: [{ ref: extra.ref, id: extra.ref, name: extra.name, hint: extra.hint, pays: g.connection.pays }, ...g.models] })), [data, extra.ref, extra.on, extra.name, extra.hint, useless]);
  const value = backup ? (now.none ? 'none' : step.backupRef || USUAL) : step.modelRef || OWN;
  const early = [{ connection: { id: extra.on, status: 'checking' }, models: [extra] }]; // until the list is here
  return <ModelPicker width="100%" label={`${backup ? 'Backup' : 'Model'} for ${stepName(step.id)}`} value={value} allowNone={backup} options={options || early} disabled={!data} onChange={(ref) => onChange(ref === OWN || ref === USUAL ? undefined : ref)} />;
}
