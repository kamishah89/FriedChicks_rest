import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { api } from '../lib/api';
import { todayDate } from '../lib/format';
import { Button, Field, Modal, NumberInput, Select, TextInput } from './ui';

type PartyType = 'customer' | 'vendor';
type TransactionKind = 'bill' | 'receipt' | 'purchase' | 'payment';
type PartyOption = { name: string; code?: string; category?: string };

export function NewPartyTransaction({
  partyType,
  initialParty,
  onClose,
  onSaved,
}: {
  partyType: PartyType;
  initialParty: string;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}) {
  const [parties, setParties] = useState<PartyOption[]>([]);
  const [party, setParty] = useState(initialParty);
  const [kind, setKind] = useState<TransactionKind>(partyType === 'customer' ? 'bill' : 'payment');
  const [date, setDate] = useState(todayDate());
  const [amount, setAmount] = useState(0);
  const [description, setDescription] = useState(partyType === 'customer' ? 'Food bill' : 'paid');
  const [paidAsBill, setPaidAsBill] = useState(false);
  const [billNumber, setBillNumber] = useState('');
  const [error, setError] = useState('');
  const [loadingParties, setLoadingParties] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const loadParties = async () => {
      try {
        const result = await api.get(`/api/${partyType === 'customer' ? 'customers' : 'vendors'}`);
        const options: PartyOption[] =
          partyType === 'customer' ? result.customers || [] : result.vendors || [];
        if (active) {
          setParties(options);
          setParty(options.find((item) => item.name === initialParty)?.name || options[0]?.name || '');
          if (!options.length) setError(`No ${partyType} accounts are available`);
        }
      } catch (e: unknown) {
        if (active) {
          setError(e instanceof Error ? e.message : `Could not load ${partyType} accounts`);
        }
      } finally {
        if (active) setLoadingParties(false);
      }
    };
    void loadParties();
    return () => {
      active = false;
    };
  }, [initialParty, partyType]);

  const submit = async () => {
    if (!party) {
      setError(`Select a ${partyType}`);
      return;
    }
    if (!date) {
      setError('Transaction date is required');
      return;
    }
    if (!amount || amount <= 0) {
      setError('Enter an amount greater than zero');
      return;
    }
    if (partyType === 'vendor' && kind === 'payment' && paidAsBill && !billNumber.trim()) {
      setError('Bill number is required');
      return;
    }

    const isDebit = kind === 'bill' || kind === 'payment';
    setBusy(true);
    setError('');
    try {
      await api.post(`/api/${partyType}-transactions`, {
        tx_date: date,
        party,
        description,
        debit: isDebit ? amount : 0,
        credit: isDebit ? 0 : amount,
        is_bill: partyType === 'vendor' && kind === 'payment' && paidAsBill,
        bill_number:
          partyType === 'vendor' && kind === 'payment' && paidAsBill ? billNumber.trim() : null,
      });
      await onSaved();
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not save the transaction');
    } finally {
      setBusy(false);
    }
  };

  const kindOptions =
    partyType === 'customer'
      ? [
          { value: 'bill', label: 'Credit sale / bill' },
          { value: 'receipt', label: 'Receipt from customer' },
        ]
      : [
          { value: 'payment', label: 'Payment to vendor' },
          { value: 'purchase', label: 'Purchase on credit' },
        ];

  return (
    <Modal
      open
      onClose={onClose}
      title={`New ${partyType} transaction`}
      subtitle="Choose an account and enter the transaction details"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={busy || loadingParties || !parties.length}>
            {busy ? <RefreshCw size={13} className="animate-spin" /> : null} Save transaction
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label={partyType === 'customer' ? 'Customer' : 'Vendor'}>
          <Select
            value={party}
            onChange={setParty}
            disabled={loadingParties}
            options={parties.map((item) => ({
              value: item.name,
              label: [item.name, item.code || item.category].filter(Boolean).join(' · '),
            }))}
          />
        </Field>
        <Field label="Transaction type">
          <Select
            value={kind}
            onChange={(value) => {
              const nextKind = value as TransactionKind;
              setKind(nextKind);
              setPaidAsBill(false);
              setBillNumber('');
              setDescription(
                nextKind === 'bill'
                  ? 'Food bill'
                  : nextKind === 'receipt'
                    ? 'Cash received'
                    : nextKind === 'purchase'
                      ? 'Purchasing'
                      : 'paid',
              );
            }}
            options={kindOptions}
          />
        </Field>
        <Field label="Date">
          <TextInput type="date" value={date} onChange={setDate} />
        </Field>
        <Field label="Amount (PKR)">
          <NumberInput value={amount} onChange={setAmount} min={0} step={100} />
        </Field>
        <Field label="Description">
          <TextInput value={description} onChange={setDescription} />
        </Field>
        {partyType === 'vendor' && kind === 'payment' ? (
          <>
            <label className="flex items-center gap-2 text-xs text-bone-400">
              <input
                type="checkbox"
                checked={paidAsBill}
                onChange={(event) => setPaidAsBill(event.target.checked)}
                className="h-4 w-4 accent-[var(--color-fried-500)]"
              />
              Paid as bill
            </label>
            {paidAsBill ? (
              <Field label="Bill number">
                <TextInput value={billNumber} onChange={setBillNumber} placeholder="Enter bill number" />
              </Field>
            ) : null}
          </>
        ) : null}
        {error ? <p className="text-[11px] text-ember-400">{error}</p> : null}
      </div>
    </Modal>
  );
}
