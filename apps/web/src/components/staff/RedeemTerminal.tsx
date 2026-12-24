"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useGetStaffOngoingCampaigns } from "@/services/campaigns/hook";
import { useGetPublicCampaignDetails } from "@/services/customer-campaigns/hook";
import { useScanParticipant } from "@/services/participant-campaign-balance/hook";
import { Scanner } from "@yudiel/react-qr-scanner";
import {
  AlertTriangle,
  CheckCircle,
  Gift,
  Loader2,
  ScanLine,
  XCircle,
} from "lucide-react";

type RewardOption = {
  id: string;
  title: string;
  description?: string;
  pointsRequired: number;
  stampsRequired: number;
  isPointsEnabled: boolean;
  isStampsEnabled: boolean;
  redemptionMethod: "points" | "stamps" | "auto";
};

export function RedeemTerminal() {
  const [participantCode, setParticipantCode] = useState("");
  const [enteredCode, setEnteredCode] = useState("");
  const [pointsBalance, setPointsBalance] = useState<number | null>(null);
  const [campaignId, setCampaignId] = useState("");
  const [openScanner, setOpenScanner] = useState(false);
  const [notify, setNotify] = useState<{
    type: "success" | "error" | "warning" | null;
    title?: string;
    message?: string;
  }>({ type: null });

  const { data: campaignsData, isLoading: isLoadingCampaigns } =
    useGetStaffOngoingCampaigns(1, 100);
  const campaigns = campaignsData?.data ?? [];

  useEffect(() => {
    if (!campaignId && campaigns.length > 0) {
      setCampaignId(campaigns[0].id);
    }
  }, [campaignId, campaigns]);

  const { data: campaignDetails, isLoading: isLoadingRewards } =
    useGetPublicCampaignDetails(campaignId);
  const { mutate: scanParticipant, isPending: isRedeeming } =
    useScanParticipant();

  const rewards = useMemo<RewardOption[]>(() => {
    const businessRewards = campaignDetails?.businessRewards ?? [];
    return businessRewards
      .filter((reward: any) => !reward.disabled)
      .map((reward: any): RewardOption | null => {
        const pointsRequired = Number(
          reward.pointsRequired ?? reward.pointRequired ?? reward.points_required ?? 0,
        );
        const stampsRequired = Number(
          reward.stampsRequired ?? reward.stamps_required ?? 0,
        );
        const isPointsEnabled =
          reward.isPointsEnabled ??
          reward.is_points_enabled ??
          pointsRequired > 0;
        const isStampsEnabled =
          reward.isStampsEnabled ??
          reward.is_stamps_enabled ??
          stampsRequired > 0;

        if (!isPointsEnabled && !isStampsEnabled) return null;

        const redemptionMethod: "points" | "stamps" | "auto" =
          isPointsEnabled && isStampsEnabled
            ? "auto"
            : isPointsEnabled
              ? "points"
              : "stamps";

        return {
          id: reward.id,
          title: reward.title,
          description: reward.description,
          pointsRequired,
          stampsRequired,
          isPointsEnabled,
          isStampsEnabled,
          redemptionMethod,
        };
      })
      .filter((reward): reward is RewardOption => reward !== null);
  }, [campaignDetails?.businessRewards]);

  const showNotify = (
    type: "success" | "error" | "warning",
    title: string,
    message: string,
  ) => {
    setNotify({ type, title, message });
  };

  const handleCodeFound = (code: string) => {
    const trimmed = code.trim();
    if (!trimmed) return;
    setParticipantCode(trimmed);
    setEnteredCode(trimmed);
    setPointsBalance(null);
    showNotify(
      "success",
      "Participant Selected",
      `Loaded participant code: ${trimmed}`,
    );
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!enteredCode.trim()) {
      showNotify("warning", "No Participant", "Please enter a participant code.");
      return;
    }
    handleCodeFound(enteredCode);
  };

  const handleRedeem = (reward: RewardOption) => {
    if (!participantCode) {
      showNotify(
        "warning",
        "No Participant",
        "Please enter or scan a participant code first.",
      );
      return;
    }
    if (!campaignId) {
      showNotify("warning", "No Campaign", "Please select a campaign first.");
      return;
    }

    scanParticipant(
      {
        participantCode,
        campaignId,
        type: "REDEEM",
        rewardId: reward.id,
        redemptionMethod: reward.redemptionMethod,
      },
      {
        onSuccess: (result: any) => {
          const newBalance =
            result?.newBalance ?? result?.campaignBalance ?? result?.campaign_balance;
          if (typeof newBalance === "number") {
            setPointsBalance(newBalance);
          }
          showNotify(
            "success",
            "Reward Redeemed",
            `${reward.title} successfully redeemed for ${participantCode}.`,
          );
        },
        onError: (error: any) => {
          showNotify(
            "error",
            "Redemption Failed",
            error?.response?.data?.message ||
              "Failed to redeem the reward. Check the participant's balance.",
          );
        },
      },
    );
  };

  const selectedCampaign = campaigns.find((campaign) => campaign.id === campaignId);
  const rewardCostLabel = (reward: RewardOption) => {
    const parts: string[] = [];
    if (reward.isPointsEnabled) parts.push(`${reward.pointsRequired} pts`);
    if (reward.isStampsEnabled) parts.push(`${reward.stampsRequired} stamps`);
    return parts.join(" / ") || "No cost configured";
  };

  return (
    <div className="min-h-[88vh] bg-white py-8 px-4 sm:px-5">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-2xl sm:text-3xl font-semibold text-gray-800">
            Redeem rewards for campaign participants
          </h1>
          <p className="text-sm text-gray-500">
            Select a campaign, then scan or enter the participant&apos;s code to redeem their reward.
          </p>
        </div>

        <AnimatePresence>
          {notify.type && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2 }}
            >
              <Alert
                variant={
                  notify.type === "success"
                    ? "default"
                    : notify.type === "warning"
                    ? "warning"
                    : "destructive"
                }
                className="border-l-4 border-orange-500 shadow-sm"
              >
                {notify.type === "success" && (
                  <CheckCircle className="h-5 w-5 text-orange-500" />
                )}
                {notify.type === "warning" && (
                  <AlertTriangle className="h-5 w-5 text-orange-500" />
                )}
                {notify.type === "error" && (
                  <XCircle className="h-5 w-5 text-orange-500" />
                )}
                <AlertTitle>{notify.title}</AlertTitle>
                <AlertDescription>{notify.message}</AlertDescription>
              </Alert>
            </motion.div>
          )}
        </AnimatePresence>

        <Card className="border-orange-200">
          <CardHeader>
            <CardTitle>Find Participant</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">Campaign</label>
              <Select value={campaignId} onValueChange={setCampaignId}>
                <SelectTrigger>
                  <SelectValue
                    placeholder={
                      isLoadingCampaigns
                        ? "Loading campaigns..."
                        : "Select campaign"
                    }
                  />
                </SelectTrigger>
                <SelectContent className="z-[10000]">
                  {campaigns.map((campaign) => (
                    <SelectItem key={campaign.id} value={campaign.id}>
                      {campaign.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
              <Input
                placeholder="Enter Participant Code or Customer Number"
                value={enteredCode}
                onChange={(e) => setEnteredCode(e.target.value)}
                className="flex-1"
              />
              <Button
                type="submit"
                className="bg-orange-500 hover:bg-orange-600 text-white"
              >
                Search
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpenScanner(true)}
              >
                Scan QR
              </Button>
            </form>
          </CardContent>
        </Card>

        {participantCode && (
          <Card className="shadow-md border-orange-200">
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center justify-between gap-2">
                <span>Participant Details</span>
                <Badge className="bg-orange-100 text-orange-800 px-3 py-1">
                  {pointsBalance != null ? `${pointsBalance} pts` : participantCode}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex flex-wrap items-center gap-2 text-sm text-gray-600">
                <span className="font-medium text-gray-800">Campaign:</span>
                <span>{selectedCampaign?.name || "Selected campaign"}</span>
              </div>

              <div className="space-y-3">
                <label className="font-medium text-gray-700">Available Rewards</label>
                {isLoadingRewards ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
                  </div>
                ) : rewards.length === 0 ? (
                  <p className="text-sm text-gray-500">
                    No rewards available for redemption in this campaign.
                  </p>
                ) : (
                  <div className="grid gap-3">
                    {rewards.map((reward) => (
                      <div
                        key={reward.id}
                        className="flex items-center justify-between gap-3 rounded-lg border p-3 hover:shadow-sm transition"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-gray-800">{reward.title}</p>
                          <p className="text-sm text-gray-500">
                            Requires{" "}
                            <Badge variant="secondary">{rewardCostLabel(reward)}</Badge>
                          </p>
                        </div>
                        <Button
                          size="sm"
                          disabled={isRedeeming}
                          onClick={() => handleRedeem(reward)}
                          className="bg-orange-500 hover:bg-orange-600 shrink-0"
                        >
                          {isRedeeming ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <>
                              <Gift className="h-4 w-4 mr-1" />
                              Redeem
                            </>
                          )}
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <Dialog open={openScanner} onOpenChange={setOpenScanner}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Scan Participant QR Code</DialogTitle>
            <DialogDescription>
              Align the participant QR code within the frame below.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 rounded-lg overflow-hidden border border-orange-200 bg-black">
            <Scanner
              onScan={(result) => {
                const code = result?.[0]?.rawValue;
                if (code) {
                  handleCodeFound(code);
                  setOpenScanner(false);
                }
              }}
              allowMultiple={false}
              scanDelay={800}
            />
          </div>
          <div className="flex justify-end mt-4">
            <Button variant="outline" onClick={() => setOpenScanner(false)}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
