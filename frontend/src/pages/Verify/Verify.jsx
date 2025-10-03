import axios from 'axios';
import React, { useContext, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'react-toastify';
import { StoreContext } from '../../Context/StoreContext';
import './Verify.css'

const Verify = () => {
  const { url } = useContext(StoreContext)
  const [searchParams] = useSearchParams();
  const success = searchParams.get("success")
  const orderId = searchParams.get("orderId")

  const navigate = useNavigate();

  const verifyPayment = async () => {
    if (!orderId) {
      navigate("/");
      return;
    }
    try {
      const payload = { success, orderId };

      if (success === "true") {
        const stored = sessionStorage.getItem("feasto_payment");
        if (!stored) {
          throw new Error("Payment details missing. Please contact support.");
        }
        const paymentDetails = JSON.parse(stored);
        payload.razorpayPaymentId = paymentDetails.razorpayPaymentId;
        payload.razorpayOrderId = paymentDetails.razorpayOrderId;
        payload.razorpaySignature = paymentDetails.razorpaySignature;
      }

      const response = await axios.post(url + "/api/order/verify", payload);
      if (response.data.success) {
        sessionStorage.removeItem("feasto_payment");
        toast.success("Payment verified");
        navigate("/myorders");
      }
      else {
        sessionStorage.removeItem("feasto_payment");
        toast.error(response.data.message || "Payment failed");
        navigate("/")
      }
    } catch (error) {
      console.log(error);
      sessionStorage.removeItem("feasto_payment");
      toast.error(error?.response?.data?.message || error?.message || "Payment verification failed");
      navigate("/")
    }
  }

  useEffect(() => {
    verifyPayment();
  }, [])

  return (
    <div className='verify'>
      <div className="spinner"></div>
    </div>
  )
}

export default Verify
