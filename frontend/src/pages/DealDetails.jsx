import {
  useCallback,
  useEffect,
  useRef,
  useState
} from 'react';

import {
  useParams,
  Link
} from 'react-router';

import {
  CheckCircle2,
  PackageCheck,
  RefreshCw,
  ShieldCheck,
  Banknote,
  CreditCard,
  QrCode
} from 'lucide-react';

import { useAuth } from '../context/AuthContext';

import DealRating from '../components/deals/DealRating';

import DealComplaint from '../components/deals/DealComplaint';

import {
  getDealDetails,
  markPaymentCompleted,
  confirmPaymentReceived,
  createRazorpayOrder,
  verifyRazorpayPayment,
  markDealHandedOver,
  confirmDealHandover
} from '../services/api';

let razorpayScriptPromise;

function loadRazorpayScript() {
  if (window.Razorpay) {
    return Promise.resolve(true);
  }

  if (razorpayScriptPromise) {
    return razorpayScriptPromise;
  }

  razorpayScriptPromise = new Promise(resolve => {
    const script = document.createElement('script');

    script.src =
      'https://checkout.razorpay.com/v1/checkout.js';

    script.async = true;

    script.onload = () => {
      resolve(Boolean(window.Razorpay));
    };

    script.onerror = () => {
      razorpayScriptPromise = null;
      script.remove();
      resolve(false);
    };

    document.body.appendChild(script);
  });

  return razorpayScriptPromise;
}

function formatPaymentMethod(method) {
  const methods = {
    cash: 'Cash on Delivery',
    razorpay: 'Razorpay Online Payment',
    razorpay_card: 'Debit / Credit Card',
    razorpay_upi: 'UPI',
    razorpay_netbanking: 'Net Banking',
    razorpay_wallet: 'Wallet',
    pending: 'Not selected',
    unselected: 'Not selected'
  };

  return methods[method] ||
    method ||
    'Not selected';
}

export default function DealDetails() {
  const { dealId } = useParams();
  const { user } = useAuth();

  const [deal, setDeal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] =
    useState(false);

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const busyRef = useRef(false);

  const loadDeal = useCallback(async () => {
    const response = await getDealDetails(dealId);

    setDeal(response);

    return response;
  }, [dealId]);

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    setError('');
    setNotice('');

    async function fetchDeal() {
      try {
        const response = await getDealDetails(dealId);

        if (!cancelled) {
          setDeal(response);
        }

      } catch (err) {
        if (!cancelled) {
          setError(
            err.message ||
            'Unable to load deal details.'
          );
        }

      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchDeal();

    return () => {
      cancelled = true;
    };
  }, [dealId]);

  async function runAction(action) {
    if (busyRef.current) return;

    busyRef.current = true;

    setActionLoading(true);
    setError('');
    setNotice('');

    try {
      await action();

    } catch (err) {
      setError(
        err.message ||
        'The requested action failed.'
      );

    } finally {
      busyRef.current = false;
      setActionLoading(false);
    }
  }

  async function handleRefresh() {
    await runAction(async () => {
      await loadDeal();
      setNotice('Deal status refreshed.');
    });
  }

  async function handleHandoverAction(action) {
    await runAction(async () => {
      if (action === 'mark') {
        await markDealHandedOver(dealId);

        setNotice(
          'Item marked as handed over.'
        );

      } else {
        await confirmDealHandover(dealId);

        setNotice(
          'Item receipt confirmed.'
        );
      }

      await loadDeal();
    });
  }

  async function handleCashAction(confirm = false) {
    await runAction(async () => {
      if (confirm) {
        await confirmPaymentReceived(dealId);

        setNotice(
          'Payment confirmed. Deal completed.'
        );

      } else {
        await markPaymentCompleted(
          dealId,
          'cash'
        );

        setNotice(
          'Cash selected. Pay the seller during handover.'
        );
      }

      await loadDeal();
    });
  }

  async function handleRazorpayPayment(method) {
    await runAction(async () => {
      const loaded = await loadRazorpayScript();

      if (!loaded || !window.Razorpay) {
        throw new Error(
          'Unable to load Razorpay Checkout.'
        );
      }

      const order = await createRazorpayOrder(
        dealId
      );

      if (order.already_paid) {
        await loadDeal();

        setNotice(
          'Your existing payment has been verified successfully.'
        );

        return;
      }

      if (
        !order.order_id ||
        !order.key_id ||
        !order.amount
      ) {
        throw new Error(
          'Invalid payment order received.'
        );
      }

      await new Promise((resolve, reject) => {
        let settled = false;
        let verifying = false;

        function finish(callback, value) {
          if (settled) return;

          settled = true;
          callback(value);
        }

        const options = {
          key: order.key_id,

          amount: order.amount,

          currency: order.currency,

          order_id: order.order_id,

          name: 'Campus Plus',

          description: `Payment for Deal #${dealId}`,

          prefill: {
            name: user?.name || '',
            email: user?.email || ''
          },

          notes: {
            deal_id: String(dealId)
          },

          theme: {
            color: '#2563eb'
          },

          handler: async response => {
            verifying = true;
            setError('');

            try {
              await verifyRazorpayPayment(
                dealId,
                response
              );

              await loadDeal();

              setNotice(
                'Payment verified successfully.'
              );

              finish(resolve);

            } catch (err) {
              finish(
                reject,
                new Error(
                  'Payment verification could not be completed. Use Check Existing Payment before paying again. ' +
                  (err.message || '')
                )
              );
            }
          },

          modal: {
            confirm_close: true,

            ondismiss: () => {
              if (verifying) return;

              setNotice(
                'Checkout closed. Check existing payment status before retrying.'
              );

              finish(resolve);
            }
          }
        };

        // Prioritize the selected payment method,
        // while retaining supported fallback options.

        if (method === 'card' || method === 'upi') {
          options.config = {
            display: {
              blocks: {
                preferred: {
                  name: method === 'card'
                    ? 'Pay using Card'
                    : 'Pay using UPI',

                  instruments: [
                    {
                      method
                    }
                  ]
                }
              },

              sequence: [
                'block.preferred'
              ],

              preferences: {
                show_default_blocks: true
              }
            }
          };
        }

        const checkout = new window.Razorpay(
          options
        );

        checkout.on(
          'payment.failed',
          event => {
            setError(
              event?.error?.description ||
              'Payment failed. You may retry from Checkout.'
            );
          }
        );

        checkout.open();
      });

      await loadDeal();
    });
  }

  async function handlePaymentRecovery() {
    await runAction(async () => {
      const result = await createRazorpayOrder(
        dealId
      );

      await loadDeal();

      if (result.already_paid) {
        setNotice(
          'Existing payment recovered and verified successfully.'
        );

      } else {
        setNotice(
          'No captured payment found for this order. If money was deducted, check Razorpay before retrying.'
        );
      }
    });
  }

  if (loading) {
    return (
      <main className="flex flex-1 items-center justify-center bg-slate-50 p-8">
        <p className="text-slate-600">
          Loading deal details...
        </p>
      </main>
    );
  }

  if (!deal?.deal) {
    return (
      <main className="flex-1 bg-slate-50 p-8">
        <p className="text-center text-red-600">
          {error || 'Deal not found.'}
        </p>
      </main>
    );
  }

  const dealInfo = deal.deal;

  const transaction =
    deal.transactions?.[0];

  const handoverStatus =
    deal.handover?.status || 'agreed';

  const isBuyer =
    Number(user?.id) ===
    Number(dealInfo.buyer_id);

  const isSeller =
    Number(user?.id) ===
    Number(dealInfo.seller_id);

  const isConfirmed =
    dealInfo.status === 'confirmed';

  const isPending =
    transaction?.status === 'pending';

  const isPaid =
    transaction?.status === 'paid';

  const isCashSelected =
    transaction?.payment_method === 'cash';

  const hasOnlineOrder =
    Boolean(transaction?.razorpay_order_id);

  const handoverSteps = [
    'agreed',
    'handed_over',
    'confirmed'
  ];

  return (
    <main className="flex-1 bg-slate-50 px-4 py-10">

      <div className="mx-auto max-w-3xl">

        <Link
          to="/dashboard"
          className="text-sm font-semibold text-blue-700 hover:underline"
        >
          ← Back to Dashboard
        </Link>

        <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">

          {/* Deal Header */}

          <div className="flex items-center gap-3">

            <div className="rounded-xl bg-blue-100 p-3 text-blue-700">
              <PackageCheck size={28} />
            </div>

            <div>

              <h1 className="text-2xl font-bold">
                Your Deal
              </h1>

              <p className="text-sm text-slate-500">
                Deal #{dealInfo.id} · Handover & Payment
              </p>

            </div>

          </div>

          {/* Deal Summary */}

          <div className="mt-6 grid gap-4 sm:grid-cols-2">

            <div className="rounded-xl bg-slate-50 p-5">

              <p className="text-sm text-slate-500">
                Agreed Amount
              </p>

              <p className="mt-2 text-3xl font-bold">
                ₹{dealInfo.agreed_amount}
              </p>

            </div>

            <div className="rounded-xl bg-slate-50 p-5">

              <p className="text-sm text-slate-500">
                Deal Status
              </p>

              <p className="mt-2 text-xl font-bold capitalize">
                {dealInfo.status}
              </p>

            </div>

          </div>

          {/* Transaction Details */}

          <div className="mt-7 border-t pt-6">

            <h2 className="text-lg font-bold">
              Transaction Details
            </h2>

            {deal.transactions?.map(item => (

              <div
                key={item.id}
                className="mt-4 space-y-3 rounded-xl bg-slate-50 p-5"
              >

                <DetailRow
                  label="Transaction ID"
                  value={item.id}
                />

                <DetailRow
                  label="Payment Status"
                  value={item.status}
                />

                <DetailRow
                  label="Amount"
                  value={`₹${item.amount}`}
                />

                <DetailRow
                  label="Payment Method"
                  value={formatPaymentMethod(
                    item.payment_method
                  )}
                />

                <DetailRow
                  label="Payment Reference"
                  value={
                    item.reference_code ||
                    'Not available'
                  }
                />

                {item.razorpay_order_id && (

                  <DetailRow
                    label="Razorpay Order ID"
                    value={item.razorpay_order_id}
                  />

                )}

              </div>

            ))}

            {!deal.transactions?.length && (

              <p className="mt-3 text-sm text-slate-500">
                No payment transaction found.
              </p>

            )}

          </div>

          {/* Payment Method Selection */}

          {isBuyer && isConfirmed && isPending && (

            <section className="mt-6 rounded-2xl border border-blue-200 bg-blue-50 p-5">

              <h2 className="text-xl font-bold">
                Choose Payment Method
              </h2>

              <p className="mt-2 text-sm text-slate-600">
                Pay securely online or select cash on delivery.
              </p>

              {isCashSelected ? (

                <div className="mt-5 flex items-center gap-4 rounded-xl border border-emerald-200 bg-emerald-50 p-5">

                  <Banknote
                    size={32}
                    className="text-emerald-600"
                  />

                  <div>

                    <h3 className="font-bold text-emerald-800">
                      Cash on Delivery Selected
                    </h3>

                    <p className="mt-2 text-sm text-emerald-700">
                      Pay the seller during handover.
                      The seller will confirm receipt.
                    </p>

                  </div>

                </div>

              ) : (

                <div className="mt-5 space-y-4">

                  {!hasOnlineOrder && (

                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() =>
                        handleCashAction(false)
                      }
                      className="flex w-full items-center gap-4 rounded-xl border bg-white p-5 text-left hover:border-emerald-500 disabled:opacity-50"
                    >

                      <div className="rounded-xl bg-emerald-100 p-3 text-emerald-700">

                        <Banknote size={30} />

                      </div>

                      <div>

                        <h3 className="font-bold">
                          Cash on Delivery
                        </h3>

                        <p className="mt-1 text-sm text-slate-500">
                          Pay cash directly to the seller.
                        </p>

                      </div>

                    </button>

                  )}

                  {/* Online Payment */}

                  <div className="rounded-xl border border-blue-200 bg-white p-5">

                    <div className="flex items-center gap-2">

                      <ShieldCheck
                        size={24}
                        className="text-blue-600"
                      />

                      <h3 className="font-bold">
                        Online Payment
                      </h3>

                    </div>

                    <p className="mt-2 text-sm text-slate-500">
                      Secure checkout powered by Razorpay.
                    </p>

                    <div className="mt-5 grid gap-3 sm:grid-cols-2">

                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() =>
                          handleRazorpayPayment('card')
                        }
                        className="flex flex-col items-center rounded-xl border p-5 hover:border-blue-500 hover:bg-blue-50 disabled:opacity-50"
                      >

                        <CreditCard
                          size={36}
                          className="text-blue-600"
                        />

                        <span className="mt-3 font-bold">
                          Debit / Credit Card
                        </span>

                        <span className="mt-2 text-xs text-slate-500">
                          Pay securely by card
                        </span>

                      </button>

                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() =>
                          handleRazorpayPayment('upi')
                        }
                        className="flex flex-col items-center rounded-xl border p-5 hover:border-blue-500 hover:bg-blue-50 disabled:opacity-50"
                      >

                        <QrCode
                          size={36}
                          className="text-blue-600"
                        />

                        <span className="mt-3 font-bold">
                          UPI / QR Code
                        </span>

                        <span className="mt-2 text-xs text-slate-500">
                          Scan or use supported UPI options
                        </span>

                      </button>

                    </div>

                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() =>
                        handleRazorpayPayment('all')
                      }
                      className="mt-4 w-full rounded-xl bg-blue-600 p-4 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                    >

                      {actionLoading
                        ? 'Please wait...'
                        : `Pay ₹${transaction.amount} — All Online Methods`}

                    </button>

                    <p className="mt-4 text-center text-xs text-slate-500">
                      Available payment methods and QR options
                      depend on Razorpay account configuration,
                      device and checkout eligibility.
                    </p>

                  </div>

                  {hasOnlineOrder && (

                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">

                      <p className="text-sm text-amber-800">
                        An online payment order already exists.
                        Cash payment is unavailable for this deal.
                        If you already paid, check its status
                        before retrying.
                      </p>

                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={handlePaymentRecovery}
                        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 p-3 font-semibold text-white disabled:opacity-50"
                      >

                        <RefreshCw size={18} />

                        Check Existing Payment

                      </button>

                    </div>

                  )}

                </div>

              )}

            </section>

          )}

          {/* Payment Success */}

          {isPaid && (

            <div className="mt-6 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-5">

              <CheckCircle2
                size={30}
                className="text-emerald-600"
              />

              <div>

                <h3 className="font-bold text-emerald-800">
                  Payment Successful
                </h3>

                <p className="mt-1 text-sm text-emerald-700">
                  Payment has been recorded successfully.
                </p>

              </div>

            </div>

          )}

          {/* Handover Progress */}

          <section className="mt-7 border-t pt-6">

            <h2 className="text-lg font-bold">
              Handover Progress
            </h2>

            <div className="mt-5 flex flex-wrap gap-2">

              {handoverSteps.map(status => {

                const completed =
                  handoverSteps.indexOf(handoverStatus) >=
                  handoverSteps.indexOf(status);

                return (

                  <span
                    key={status}
                    className={`rounded-full px-4 py-2 text-sm font-semibold capitalize ${
                      completed
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >

                    {status.replaceAll('_', ' ')}

                  </span>

                );
              })}

            </div>

            {isSeller &&
              isConfirmed &&
              handoverStatus === 'agreed' && (

                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() =>
                    handleHandoverAction('mark')
                  }
                  className="mt-5 w-full rounded-xl bg-blue-600 p-4 font-semibold text-white disabled:opacity-50"
                >

                  Mark as Handed Over

                </button>

              )}

            {isBuyer &&
              isConfirmed &&
              handoverStatus === 'handed_over' && (

                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() =>
                    handleHandoverAction('confirm')
                  }
                  className="mt-5 w-full rounded-xl bg-emerald-600 p-4 font-semibold text-white disabled:opacity-50"
                >

                  Confirm Received

                </button>

              )}

            {handoverStatus === 'confirmed' && (

              <div className="mt-5 flex items-center gap-2 rounded-xl bg-emerald-50 p-4 font-semibold text-emerald-700">

                <CheckCircle2 size={22} />

                Handover completed successfully.

              </div>

            )}

          </section>

          {/* Seller Payment Confirmation */}

          {isSeller &&
            isConfirmed &&
            handoverStatus === 'confirmed' &&
            (
              isPaid ||
              (
                isPending &&
                isCashSelected &&
                !hasOnlineOrder
              )
            ) && (

              <button
                type="button"
                disabled={actionLoading}
                onClick={() =>
                  handleCashAction(true)
                }
                className="mt-5 w-full rounded-xl bg-emerald-600 p-4 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >

                {actionLoading
                  ? 'Please wait...'
                  : isPending
                    ? 'Confirm Cash Received'
                    : 'Confirm Payment and Complete Deal'}

              </button>

            )}

          {/* Error and Success Messages */}

          {notice && (

            <div
              role="status"
              className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-700"
            >
              {notice}
            </div>

          )}

          {error && (

            <div
              role="alert"
              className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700"
            >
              {error}
            </div>

          )}

          {/* Refresh */}

          <button
            type="button"
            disabled={actionLoading}
            onClick={handleRefresh}
            className="mt-5 flex items-center gap-2 text-sm font-semibold text-blue-700 disabled:opacity-50"
          >

            <RefreshCw
              size={17}
              className={
                actionLoading
                  ? 'animate-spin'
                  : ''
              }
            />

            Refresh Deal Status

          </button>

          {/* Existing Rating Component */}

          <DealRating
            dealId={dealInfo.id}
            dealStatus={dealInfo.status}
            isBuyer={isBuyer}
          />

          {/* Existing Complaint Component */}

          {(isBuyer || isSeller) && (

            <div className="mt-6">

              <DealComplaint
                dealId={dealInfo.id}
              />

            </div>

          )}

        </section>

      </div>

    </main>
  );
}

function DetailRow({ label, value }) {
  return (
    <div className="flex justify-between gap-4">

      <span className="text-sm text-slate-500">
        {label}
      </span>

      <span className="break-all text-right text-sm font-semibold">
        {value}
      </span>

    </div>
  );
}