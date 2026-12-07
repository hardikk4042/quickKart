// src/pages/ReviewPage.jsx
import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { CheckCircle } from 'lucide-react';
import StarRating from '@components/common/StarRating';
import { orderAPI } from '@services/order.api';
import { reviewAPI } from '@services/review.api';
import toast from 'react-hot-toast';

export default function ReviewPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();

  const [order, setOrder]                   = useState(null);
  const [loadingOrder, setLoadingOrder]     = useState(true);
  const [productId, setProductId]           = useState('');
  const [productRating, setProductRating]   = useState(0);
  const [deliveryRating, setDeliveryRating] = useState(0);
  const [title, setTitle]                   = useState('');
  const [review, setReview]                 = useState('');
  const [submitting, setSubmitting]         = useState(false);

  useEffect(() => {
    document.title = 'Rate Your Experience — QuickKart';
    let active = true;
    setLoadingOrder(true);
    orderAPI.getOrder(orderId)
      .then((o) => {
        if (!active) return;
        setOrder(o);
        if (o?.items?.length > 0) {
          setProductId(o.items[0].productId || o.items[0].id);
        }
      })
      .catch(() => {
        if (active) setOrder(null);
      })
      .finally(() => {
        if (active) setLoadingOrder(false);
      });
    return () => { active = false; };
  }, [orderId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (productRating === 0) {
      toast.error('Please rate the product');
      return;
    }

    setSubmitting(true);
    try {
      await reviewAPI.createReview({
        productId: productId || 'general',
        orderId,
        rating: productRating,
        deliveryRating: deliveryRating || null,
        title: title.trim(),
        body: review.trim(),
      });
      toast.success('Review submitted! Thank you 🙏');
      navigate('/orders');
    } catch (err) {
      toast.error(err?.message || 'Failed to submit review');
    } finally {
      setSubmitting(false);
    }
  };

  const items = order?.items || [];

  return (
    <div className="max-w-lg mx-auto px-4 py-8 pb-24">
      <div className="bg-white rounded-3xl shadow-card p-8">
        <div className="text-center mb-8">
          <span className="text-5xl mb-4 block">⭐</span>
          <h1 className="text-2xl font-extrabold text-dark-900">Rate Your Experience</h1>
          <p className="text-dark-400 text-sm mt-1">
            Order #{order?.orderNumber || orderId}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Item selector (when order has items) */}
          {!loadingOrder && items.length > 0 && (
            <div>
              <label htmlFor="review-product" className="text-sm font-semibold text-dark-700 mb-2 block">
                Select Item to Review
              </label>
              <select
                id="review-product"
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                className="input text-sm"
              >
                {items.map((item) => {
                  const pid = item.productId || item.id;
                  return (
                    <option key={pid} value={pid}>
                      {item.name} (×{item.quantity})
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          {/* Product rating */}
          <div className="bg-dark-50 rounded-2xl p-5">
            <p className="font-semibold text-dark-900 mb-3">Product Quality</p>
            <StarRating
              rating={productRating}
              showCount={false}
              interactive
              onRate={setProductRating}
              size={32}
            />
            <p className="text-xs text-dark-400 mt-2">
              {productRating === 0 ? 'Tap to rate' :
               productRating <= 2 ? 'Poor 😞' :
               productRating === 3 ? 'Average 😐' :
               productRating === 4 ? 'Good 😊' : 'Excellent 🤩'}
            </p>
          </div>

          {/* Delivery rating */}
          <div className="bg-dark-50 rounded-2xl p-5">
            <p className="font-semibold text-dark-900 mb-3">Delivery Experience</p>
            <StarRating
              rating={deliveryRating}
              showCount={false}
              interactive
              onRate={setDeliveryRating}
              size={32}
            />
            <p className="text-xs text-dark-400 mt-2">
              {deliveryRating === 0 ? 'Tap to rate' :
               deliveryRating <= 2 ? 'Poor 😞' :
               deliveryRating === 3 ? 'Average 😐' :
               deliveryRating === 4 ? 'Good 😊' : 'Lightning fast 🚀'}
            </p>
          </div>

          {/* Review title */}
          <div>
            <label className="text-sm font-semibold text-dark-700 mb-2 block">
              Review Title <span className="text-dark-400 font-normal">(optional)</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Fresh and well-packaged!"
              className="input"
              maxLength={100}
            />
          </div>

          {/* Text review */}
          <div>
            <label className="text-sm font-semibold text-dark-700 mb-2 block">
              Write a Review <span className="text-dark-400 font-normal">(optional)</span>
            </label>
            <textarea
              value={review}
              onChange={(e) => setReview(e.target.value)}
              placeholder="Tell us about your experience — the freshness, packaging, delivery speed..."
              rows={4}
              className="input resize-none"
              maxLength={2000}
            />
            <p className="text-xs text-dark-400 mt-1 text-right">{review.length}/2000</p>
          </div>

          {/* Powered by MongoDB badge */}
          <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-xl px-4 py-2.5">
            <span className="text-lg">🍃</span>
            <p className="text-xs text-green-700 font-medium">
              Reviews are stored in <strong>MongoDB</strong> — a NoSQL document database
            </p>
          </div>

          <button
            type="submit"
            disabled={submitting || productRating === 0}
            className="btn-primary w-full py-3.5 text-base disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {submitting ? (
              <><span className="w-4 h-4 border-2 border-dark-900 border-t-transparent rounded-full animate-spin" /> Submitting...</>
            ) : (
              <><CheckCircle size={18} /> Submit Review</>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
