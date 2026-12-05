import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { api } from '../lib/api';
import { todayDate } from '../lib/format';
import { Button, Field, Modal, NumberInput, TextInput } from './ui';

export type LedgerTransaction = {
  id: number | string;
  date: string;
  description?: string | null;
  debit: number;
  credit: number;
};

export function TransactionEditor({
  type,
  party,
  transaction,
  onClose,
  onSaved,
}: {
  type: 'customer' | 'vendor';
  party: string;
  transaction: LedgerTransaction;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}) {
  const [date, setDate] = useState(transaction.date || todayDate());
  const [description, setDescription] = useState(transaction.description || '');
  const [debit, setDebit] = useState(Number(transaction.debit) || 0);
  const [credit, setCredit] = useState(Number(transaction.credit) || 0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!date) {
      setError('Transaction date is required');
      return;
    }
    if (debit < 0 || credit < 0 || (!debit && !credit)) {
      setError('Enter a debit or credit amount greater than zero');
      return;
    }

    setBusy(true);
    try {
      await api.put(`/api/${type}-transactions`, {
        id: transaction.id,
        tx_date: date,
        party,
        description,
        debit,
        credit,
      });
      await onSaved();
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not update the transaction');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Edit ${type} transaction`}
      subtitle={party}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={busy}>
            {busy ? <RefreshCw size={13} className="animate-spin" /> : null} Save transaction
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Date">
          <TextInput type="date" value={date} onChange={setDate} />
        </Field>
        <Field label="Description">
          <TextInput value={description} onChange={setDescription} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={type === 'customer' ? 'Debit (bill)' : 'Debit (payment)'}>
            <NumberInput value={debit} onChange={setDebit} min={0} />
          </Field>
          <Field label={type === 'customer' ? 'Credit (receipt)' : 'Credit (purchase)'}>
            <NumberInput value={credit} onChange={setCredit} min={0} />
          </Field>
        </div>
        {error ? <p className="text-[11px] text-ember-400">{error}</p> : null}
      </div>
    </Modal>
  );
}
