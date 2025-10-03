import orderModel from "../models/orderModel.js";
import userModel from "../models/userModel.js";
import Razorpay from "razorpay";
import crypto from "crypto";

const currency = (process.env.CURRENCY || "INR").toUpperCase();

const createRazorpayInstance = () => {
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
        throw new Error("Razorpay credentials are not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.");
    }

    return new Razorpay({ key_id: keyId, key_secret: keySecret });
};

// Placing User Order for Frontend
const placeOrder = async (req, res) => {
    let newOrder;
    try {
        const cartTotal = Number(req.body.amount ?? 0);
        if (!cartTotal || Number.isNaN(cartTotal)) {
            throw new Error("Invalid order amount supplied.");
        }

        newOrder = new orderModel({
            userId: req.body.userId,
            items: req.body.items,
            amount: cartTotal,
            address: req.body.address,
        });

        await newOrder.save();
        await userModel.findByIdAndUpdate(req.body.userId, { cartData: {} });

        const razorpay = createRazorpayInstance();
        const amountInPaise = Math.round(cartTotal * 100 * 80);

        const razorpayOrder = await razorpay.orders.create({
            amount: amountInPaise,
            currency,
            receipt: newOrder._id.toString(),
            notes: {
                orderId: newOrder._id.toString(),
            },
        });

        res.json({
            success: true,
            order: razorpayOrder,
            orderId: newOrder._id,
            key: process.env.RAZORPAY_KEY_ID,
            amount: cartTotal,
            currency,
        });

    } catch (error) {
        console.log(error);
        if (newOrder?._id) {
            await orderModel.findByIdAndDelete(newOrder._id);
        }
        res.json({ success: false, message: error.message || "Error" })
    }
}

// Listing Order for Admin panel
const listOrders = async (req, res) => {
    try {
        const orders = await orderModel.find({});
        res.json({ success: true, data: orders })
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: "Error" })
    }
}

// User Orders for Frontend
const userOrders = async (req, res) => {
    try {
        const orders = await orderModel.find({ userId: req.body.userId });
        res.json({ success: true, data: orders })
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: "Error" })
    }
}

const updateStatus = async (req, res) => {
    console.log(req.body);
    try {
        await orderModel.findByIdAndUpdate(req.body.orderId, { status: req.body.status });
        res.json({ success: true, message: "Status Updated" })
    } catch (error) {
        res.json({ success: false, message: "Error" })
    }

}

const verifyOrder = async (req, res) => {
    const { orderId, success, razorpayPaymentId, razorpayOrderId, razorpaySignature } = req.body;

    try {
        if (success === "true") {
            if (!razorpayPaymentId || !razorpayOrderId || !razorpaySignature) {
                throw new Error("Incomplete Razorpay payment data.");
            }

            const keySecret = process.env.RAZORPAY_KEY_SECRET;
            if (!keySecret) {
                throw new Error("Razorpay secret is not configured.");
            }

            const expectedSignature = crypto
                .createHmac("sha256", keySecret)
                .update(`${razorpayOrderId}|${razorpayPaymentId}`)
                .digest("hex");

            if (expectedSignature !== razorpaySignature) {
                await orderModel.findByIdAndDelete(orderId);
                return res.json({ success: false, message: "Payment verification failed" });
            }

            await orderModel.findByIdAndUpdate(orderId, { payment: true });
            return res.json({ success: true, message: "Payment verified" });
        } else {
            await orderModel.findByIdAndDelete(orderId);
            return res.json({ success: false, message: "Payment failed" });
        }
    } catch (error) {
        console.log(error);
        if (orderId) {
            await orderModel.findByIdAndDelete(orderId);
        }
        res.json({ success: false, message: error.message || "Not Verified" });
    }
}

export { placeOrder, listOrders, userOrders, updateStatus, verifyOrder }
