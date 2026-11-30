import { useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router';
import { CheckCircle2, PackageCheck, RefreshCw, ShieldCheck } from 'lucide-react';

import { useAuth } from '../context/AuthContext';
import DealRating from '../components/deals/DealRating';
import DealComplaint from '../components/deals/DealComplaint';
import {
  getDealDetails,
  createRazorpayOrder,
  verifyRazorpayPayment,
  markDealHandedOver,
  confirmDealHandover,
} from '../services/api';

let razorpayScriptPromise;

function loadRazorpayScript() {
  if (window.Razorpay) return Promise.resolve(true);
  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => {
      razorpayScriptPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });

  return razorpayScriptPromise;
}

export default function DealDetails() {
  const { dealId } = useParams();
  const { user } = useAuth();

  const [deal, setDeal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadDeal = useCallback(async () => {
    try {
      setError('');
      const response = await getDealDetails(dealId);
      setDeal(response);
    } catch (err) {
      setError(err.message || 'Unable to load deal details.');
    } finally {
      setLoading(false);
    }
  }, [dealId]);

  useEffect(() => {
    let cancelled = false;

    async function fetchDeal() {
      try {
        const response = await getDealDetails(dealId);
        if (!cancelled) {
          setDeal(response);
          setError('');
        }
      } catch (err) {
        if (!cancelled) setError(err.message || 'Unable to load deal details.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchDeal();
    return () => { cancelled = true; };
  }, [dealId]);

  async function handleHandoverAction(action) {
    try {
      setActionLoading(true);
      setError('');
      setNotice('');

      if (action === 'mark') {
        await markDealHandedOver(dealId);
      } else {
        await confirmDealHandover(dealId);
      }

      await loadDeal();
    } catch (err) {
      setError(err.message || 'Action could not be completed.');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleRazorpayPayment() {
    try {
      setActionLoading(true);
      setError('');
      setNotice('');

      const order = await createRazorpayOrder(dealInfo.id);
      const scriptLoaded = await loadRazorpayScript();

      if (!scriptLoaded || !window.Razorpay) {
        throw new Error('Unable to load Razorpay Checkout. Check your internet connection and try again.');
      }

      await new Promise((resolve, reject) => {
        let settled = false;
        const finish = (callback, value) => {
          if (settled) return;
          settled = true;
          callback(value);
        };

        const checkout = new window.Razorpay({
          key: order.key_id,
          amount: order.amount,
          currency: order.currency,
          name: 'Campus Plus',
          description: `Payment for Deal #${dealInfo.id}`,
          order_id: order.order_id,
          prefill: {
            name: user?.name || '',
            email: user?.email || '',
          },
          notes: { deal_id: String(dealInfo.id) },
          theme: { color: '#2563eb' },
          handler: async (response) => {
            try {
              await verifyRazorpayPayment(dealInfo.id, response);
              setNotice('Payment verified successfully. Your transaction is now marked as paid.');
              await loadDeal();
              finish(resolve);
            } catch (verificationError) {
              setError(verificationError.message || 'Payment verification failed. Do not retry until you refresh the deal status.');
              finish(reject, verificationError);
            }
          },
          modal: {
            ondismiss: () => {
              setNotice('Payment window was closed. No payment was marked as successful.');
              finish(resolve);
            },
          },
        });

        checkout.on('payment.failed', (event) => {
          const description = event?.error?.description || 'The payment could not be completed.';
          setError(description);
          finish(resolve);
        });

        checkout.open();
      });
    } catch (err) {
      setError(err.message || 'Unable to start Razorpay payment.');
    } finally {
      setActionLoading(false);
    }
  }

  if (loading) {
    return (
      <main className="flex flex-1 items-center justify-center bg-slate-50 p-8">
        <p className="text-slate-600">Loading deal details...</p>
      </main>
    );
  }

  if (!deal) {
    return (
      <main className="flex-1 bg-slate-50 px-4 py-12">
        <p className="text-center text-red-600">{error || 'Deal not found.'}</p>
      </main>
    );
  }

  const dealInfo = deal.deal;
  const handoverStatus = deal.handover?.status || 'agreed';
  const isSeller = Number(user?.id) === Number(dealInfo?.seller_id);
  const isBuyer = Number(user?.id) === Number(dealInfo?.buyer_id);
  const latestTransaction = deal.transactions?.[0];

  return (
    <main className="flex-1 bg-slate-50 px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <Link to="/dashboard" className="text-sm font-semibold text-blue-700 hover:underline">
          ← Back to Dashboard
        </Link>

        <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-100 p-3 text-blue-700">
              <PackageCheck size={25} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Your Deal</h1>
              <p className="text-sm text-slate-500">Deal #{dealInfo.id} · Handover & Payment</p>
            </div>
          </div>

          <div className="mt-7 grid grid-cols-2 gap-4">
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Agreed Amount</p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                ₹{dealInfo.agreed_amount ?? deal.agreedAmount ?? '—'}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Deal Status</p>
              <p className="mt-1 font-bold capitalize text-slate-900">{dealInfo.status || '—'}</p>
            </div>
          </div>

          <div className="mt-7 border-t border-slate-200 pt-6">
            <h2 className="font-bold text-slate-900">Transaction Details</h2>
            {deal.transactions?.length > 0 ? deal.transactions.map((transaction) => (
              <div key={transaction.id} className="mt-4 rounded-xl bg-slate-50 p-4">
                <div className="flex justify-between gap-3">
                  <span className="text-sm text-slate-500">Payment Status</span>
                  <span className={`font-semibold capitalize ${transaction.status === 'paid' ? 'text-emerald-600' : 'text-amber-600'}`}>
                    {transaction.status}
                  </span>
                </div>
                <div className="mt-3 flex justify-between gap-3">
                  <span className="text-sm text-slate-500">Amount</span>
                  <span className="font-semibold">₹{transaction.amount}</span>
                </div>
                <div className="mt-3 flex justify-between gap-3">
                  <span className="text-sm text-slate-500">Payment Method</span>
                  <span className="font-semibold uppercase">{transaction.payment_method || 'Not selected'}</span>
                </div>
                <div className="mt-3 flex justify-between gap-3">
                  <span className="text-sm text-slate-500">Payment Reference</span>
                  <span className="font-semibold break-all">{transaction.reference_code || 'Not available'}</span>
                </div>
              </div>
            )) : (
              <p className="mt-3 text-sm text-slate-500">No transaction has been created for this deal yet.</p>
            )}
          </div>

          {latestTransaction?.status === 'pending' && isBuyer && dealInfo.status !== 'completed' && (
            <div className="mt-5 rounded-xl border border-blue-100 bg-blue-50 p-4">
              <div className="flex items-center gap-2 text-blue-900">
                <ShieldCheck size={19} />
                <h3 className="font-semibold">Secure online payment</h3>
              </div>
              <p className="mt-2 text-sm text-blue-800">
                Pay ₹{latestTransaction.amount} using Razorpay. The payment will only be marked paid after the backend verifies Razorpay's signature.
              </p>
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleRazorpayPayment}
                className="mt-4 w-full rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {actionLoading ? 'Opening secure checkout...' : 'Pay with Razorpay'}
              </button>
            </div>
          )}

          {latestTransaction?.status === 'paid' && (
            <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-700">
              Payment verified and recorded successfully.
            </p>
          )}

          {notice && <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}
          {error && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}

          <div className="mt-7 border-t border-slate-200 pt-6">
            <h2 className="font-bold text-slate-900">Handover Progress</h2>
            <p className="mt-2 text-sm text-slate-600">
              Current status:
              <span className="ml-2 font-semibold capitalize text-blue-700">
                {handoverStatus.replaceAll('_', ' ')}
              </span>
            </p>

            <div className="mt-5 flex flex-wrap gap-2">
              {['agreed', 'handed_over', 'confirmed'].map((status) => {
                const completed = ['agreed', 'handed_over', 'confirmed'].indexOf(handoverStatus) >=
                  ['agreed', 'handed_over', 'confirmed'].indexOf(status);
                return (
                  <span
                    key={status}
                    className={`rounded-full px-3 py-2 text-xs font-semibold capitalize ${completed ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}
                  >
                    {status.replaceAll('_', ' ')}
                  </span>
                );
              })}
            </div>

            {isSeller && handoverStatus === 'agreed' && (
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => handleHandoverAction('mark')}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                <PackageCheck size={18} />
                {actionLoading ? 'Please wait...' : 'Mark as Handed Over'}
              </button>
            )}

            {isBuyer && handoverStatus === 'handed_over' && (
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => handleHandoverAction('confirm')}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                <CheckCircle2 size={18} />
                {actionLoading ? 'Please wait...' : 'Confirm Received'}
              </button>
            )}

            {handoverStatus === 'confirmed' && (
              <p className="mt-6 flex items-center gap-2 rounded-xl bg-emerald-50 p-4 font-semibold text-emerald-700">
                <CheckCircle2 size={20} />
                Handover completed successfully!
              </p>
            )}

            <button
              type="button"
              onClick={loadDeal}
              className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-blue-700"
            >
              <RefreshCw size={15} />
              Refresh status
            </button>
          </div>

          <DealRating dealId={dealInfo.id} dealStatus={dealInfo.status} isBuyer={isBuyer} />
          {(isBuyer || isSeller) && (
            <div className="mt-6">
              <DealComplaint dealId={dealInfo.id} />
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
