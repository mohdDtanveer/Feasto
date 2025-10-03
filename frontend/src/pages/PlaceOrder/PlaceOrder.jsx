import React, { useContext, useEffect, useState } from 'react'
import './PlaceOrder.css'
import { StoreContext } from '../../Context/StoreContext'
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import axios from 'axios';

const PlaceOrder = () => {

    const [data, setData] = useState({
        firstName: "",
        lastName: "",
        email: "",
        street: "",
        city: "",
        state: "",
        zipcode: "",
        country: "",
        phone: ""
    })

    const [isProcessing, setIsProcessing] = useState(false);

    const { getTotalCartAmount, token, food_list, cartItems, url } = useContext(StoreContext);

    const navigate = useNavigate();

    const loadRazorpay = () => {
        if (window.Razorpay) {
            return Promise.resolve(true);
        }

        return new Promise((resolve) => {
            const script = document.createElement("script");
            script.src = "https://checkout.razorpay.com/v1/checkout.js";
            script.onload = () => resolve(true);
            script.onerror = () => resolve(false);
            document.body.appendChild(script);
        });
    };

    const onChangeHandler = (event) => {
        const name = event.target.name
        const value = event.target.value
        setData(data => ({ ...data, [name]: value }))
    }

    const placeOrder = async (e) => {
        e.preventDefault()

        if (isProcessing) {
            return;
        }

        const orderItems = food_list.reduce((acc, item) => {
            if (cartItems[item._id] > 0) {
                acc.push({ ...item, quantity: cartItems[item._id] });
            }
            return acc;
        }, []);

        if (orderItems.length === 0) {
            toast.error("Your cart is empty");
            return;
        }

        const deliveryFee = getTotalCartAmount() === 0 ? 0 : 5;
        const orderData = {
            address: data,
            items: orderItems,
            amount: getTotalCartAmount() + deliveryFee,
        }

        let createdOrderId = null;
        try {
            setIsProcessing(true);
            const response = await axios.post(url + "/api/order/place", orderData, { headers: { token } });

            if (!response.data.success) {
                throw new Error(response.data.message || "Failed to create order");
            }

            const sdkReady = await loadRazorpay();
            if (!sdkReady) {
                await axios.post(url + "/api/order/verify", { success: "false", orderId: response.data.orderId });
                throw new Error("Unable to load Razorpay SDK");
            }

            const { order, key, orderId, currency } = response.data;
            createdOrderId = orderId;

            const options = {
                key,
                amount: order.amount,
                currency,
                name: "Feasto",
                description: "Order Payment",
                order_id: order.id,
                prefill: {
                    name: `${data.firstName} ${data.lastName}`.trim(),
                    email: data.email,
                    contact: data.phone,
                },
                notes: {
                    orderId,
                },
                handler: async (paymentResponse) => {
                    sessionStorage.setItem("feasto_payment", JSON.stringify({
                        orderId,
                        razorpayPaymentId: paymentResponse.razorpay_payment_id,
                        razorpayOrderId: paymentResponse.razorpay_order_id,
                        razorpaySignature: paymentResponse.razorpay_signature,
                    }));
                    navigate(`/verify?success=true&orderId=${orderId}`);
                },
                modal: {
                    ondismiss: async () => {
                        await axios.post(url + "/api/order/verify", { success: "false", orderId }).catch(() => { });
                        toast.info("Payment cancelled");
                        navigate('/cart');
                    }
                },
                theme: {
                    color: "#ff4d4f",
                }
            };

            const razorpayObject = new window.Razorpay(options);
            razorpayObject.on("payment.failed", async (response) => {
                await axios.post(url + "/api/order/verify", { success: "false", orderId }).catch(() => { });
                toast.error(response.error?.description || "Payment failed");
                navigate('/cart');
            });

            razorpayObject.open();
        } catch (error) {
            console.log(error);
            const errorMessage = error?.response?.data?.message || error?.message || "Something went wrong";
            if (createdOrderId) {
                await axios.post(url + "/api/order/verify", { success: "false", orderId: createdOrderId }).catch(() => { });
            }
            toast.error(errorMessage);
        } finally {
            setIsProcessing(false);
        }
    }

    useEffect(() => {
        if (!token) {
            toast.error("to place an order sign in first")
            navigate('/cart')
        }
        else if (getTotalCartAmount() === 0) {
            navigate('/cart')
        }
    }, [token])

    return (
        <form onSubmit={placeOrder} className='place-order'>
            <div className="place-order-left">
                <p className='title'>Delivery Information</p>
                <div className="multi-field">
                    <input type="text" name='firstName' onChange={onChangeHandler} value={data.firstName} placeholder='First name' required />
                    <input type="text" name='lastName' onChange={onChangeHandler} value={data.lastName} placeholder='Last name' required />
                </div>
                <input type="email" name='email' onChange={onChangeHandler} value={data.email} placeholder='Email address' required />
                <input type="text" name='street' onChange={onChangeHandler} value={data.street} placeholder='Street' required />
                <div className="multi-field">
                    <input type="text" name='city' onChange={onChangeHandler} value={data.city} placeholder='City' required />
                    <input type="text" name='state' onChange={onChangeHandler} value={data.state} placeholder='State' required />
                </div>
                <div className="multi-field">
                    <input type="text" name='zipcode' onChange={onChangeHandler} value={data.zipcode} placeholder='Zip code' required />
                    <input type="text" name='country' onChange={onChangeHandler} value={data.country} placeholder='Country' required />
                </div>
                <input type="text" name='phone' onChange={onChangeHandler} value={data.phone} placeholder='Phone' required />
            </div>
            <div className="place-order-right">
                <div className="cart-total">
                    <h2>Cart Totals</h2>
                    <div>
                        <div className="cart-total-details"><p>Subtotal</p><p>${getTotalCartAmount()}</p></div>
                        <hr />
                        <div className="cart-total-details"><p>Delivery Fee</p><p>${getTotalCartAmount() === 0 ? 0 : 5}</p></div>
                        <hr />
                        <div className="cart-total-details"><b>Total</b><b>${getTotalCartAmount() === 0 ? 0 : getTotalCartAmount() + 5}</b></div>
                    </div>
                </div>
                <button className='place-order-submit' type='submit' disabled={isProcessing}>
                    {isProcessing ? 'Processing...' : 'Proceed To Payment'}
                </button>
            </div>
        </form>
    )
}

export default PlaceOrder
