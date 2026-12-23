"use client";

import { useState } from "react";
import QRCode from "react-qr-code";
import { motion } from "framer-motion";
import { QrCode, Coins, ArrowRight } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface RedemptionContentProps {
  /** The participant's 9-character unique code, used for the redemption QR. */
  participantCode: string;
  isAdmin?: boolean;
}

export default function RedemptionContent({
  participantCode,
  isAdmin = false,
}: RedemptionContentProps) {
  const [method, setMethod] = useState<string | null>(null);

  return (
    <div className="relative min-h-[90vh] overflow-hidden">
      {/* Diagonal Background */}
      <div className="absolute inset-0 bg-linear-to-br from-orange-500 to-orange-600 transform -skew-y-6 origin-top-left"></div>

      {/* Foreground Content */}
      <div className="relative z-10 flex flex-col items-center justify-center min-h-[90vh] px-4 text-white overflow-hidden">
        <motion.h1
          initial={{ opacity: 0, y: -30 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-4xl font-bold mb-8 text-center"
        >
          {method
            ? isAdmin
              ? "Participant QR Code"
              : "Your Redemption QR Code"
            : isAdmin
              ? "View Participant Redemption Methods"
              : "Choose How You’d Like to Redeem Your Reward"}
        </motion.h1>

        {!method ? (
          <div
            className={`grid grid-cols-1 ${
              isAdmin ? "max-w-sm" : "md:grid-cols-2 max-w-2xl"
            } gap-6 w-full`}
          >
            {/* QR Code Option */}
            <button
              type="button"
              onClick={() => setMethod("qr")}
              className="w-full text-left"
            >
              <Card className="bg-white/90 text-gray-800 rounded-2xl shadow-xl hover:scale-105 transition-transform cursor-pointer">
                <CardContent className="flex flex-col items-center justify-center p-6 text-center">
                  <QrCode className="w-12 h-12 text-orange-500 mb-3" />
                  <h3 className="text-lg font-semibold">
                    {isAdmin ? "View QR Code" : "Show Redemption QR Code"}
                  </h3>
                  <p className="text-sm text-gray-500 mt-2">
                    {isAdmin
                      ? "View the participant’s unique redemption QR code."
                      : "Show this QR code at the counter to earn points or redeem rewards."}
                  </p>
                </CardContent>
              </Card>
            </button>

            {/* Credits & Rewards */}
            {!isAdmin && (
              <Link href="/participant/credits">
                <Card className="h-full bg-white/90 text-gray-800 rounded-2xl shadow-xl hover:scale-105 transition-transform cursor-pointer border-2 border-blue-500/20">
                  <CardContent className="flex flex-col items-center justify-center p-6 text-center">
                    <Coins className="w-12 h-12 text-blue-600 mb-3" />
                    <h3 className="text-lg font-semibold">
                      Credits &amp; Rewards
                    </h3>
                    <p className="text-sm text-gray-500 mt-2">
                      Manage your earned credits and unlock them as cashback.
                    </p>
                    <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-blue-700">
                      Open Credits &amp; Rewards
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </CardContent>
                </Card>
              </Link>
            )}
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white text-gray-900 rounded-2xl shadow-xl p-8 max-w-md w-full mt-4 text-center"
          >
            {method === "qr" && (
              <>
                <h2 className="text-2xl font-bold mb-4 text-orange-600">
                  {isAdmin ? "Participant QR Code" : "Your QR Code"}
                </h2>
                {participantCode ? (
                  <>
                    <div className="bg-white p-4 rounded-xl inline-block border border-gray-100">
                      <QRCode value={participantCode} size={180} />
                    </div>
                    <p className="mt-4 text-sm font-mono font-bold tracking-widest text-gray-800">
                      {participantCode}
                    </p>
                    <p className="text-sm text-gray-600 mt-2">
                      {isAdmin
                        ? "This is the participant’s unique redemption code."
                        : "Show this QR code at the counter to earn points or redeem your rewards."}
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-gray-500 py-8">
                    No redemption code is available for this account yet.
                  </p>
                )}
              </>
            )}

            <Button
              onClick={() => setMethod(null)}
              variant="outline"
              className="mt-6"
            >
              ← Back
            </Button>
          </motion.div>
        )}
      </div>
    </div>
  );
}
