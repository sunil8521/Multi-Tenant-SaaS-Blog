import type React from "react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Upload,
  Save,
  Trash2,
  AlertTriangle,
  Loader2,
  Palette,
  CreditCard,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
import { useSearchParams } from "react-router-dom";
import {
  useGetTeamSettingsQuery,
  useUpdateTeamSettingsMutation,
} from "@/state/api/teamApi";
import {
  useGetPlansQuery,
  useGetSubscriptionQuery,
  useCreateCheckoutSessionMutation,
  useConfirmCheckoutSessionMutation,
  useCancelSubscriptionMutation,
  useGetInvoicesQuery,
  type PlanItem,
  type InvoiceItem,
} from "@/state/api/paymentApi";

export default function TeamSettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: teamData } = useGetTeamSettingsQuery();
  const [updateTeamSettings] = useUpdateTeamSettingsMutation();

  const { data: plansData, isLoading: isLoadingPlans } = useGetPlansQuery();
  const { data: subscriptionData, isLoading: isLoadingSubscription } =
    useGetSubscriptionQuery();
  const { data: invoicesData } = useGetInvoicesQuery();
  const [createCheckoutSession, { isLoading: isCreatingCheckout }] =
    useCreateCheckoutSessionMutation();
  const [confirmCheckoutSession] = useConfirmCheckoutSessionMutation();
  const [cancelSubscription, { isLoading: isCancelling }] =
    useCancelSubscriptionMutation();

  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("general");
  const [settings, setSettings] = useState({
    teamName: "",
    subdomain: "",
    description: "",
    category: "Technology",
    logo: "/placeholder.svg?key=logo",
    primaryColor: "#3B82F6",
    customCSS: `/* Custom styles for your blog */
.post-content {
  font-family: 'Inter', sans-serif;
  line-height: 1.6;
}`,
    allowComments: true,
    moderateComments: true,
    enableAnalytics: true,
    enableSEO: true,
    enableNewsletter: false,
  });

  useEffect(() => {
    const team = teamData?.team;
    if (!team) return;
    setSettings((prev) => ({
      ...prev,
      teamName: team.name || "",
      subdomain: team.subdomain || "",
      description: team.description || "",
      category: team.category || "Technology",
    }));
  }, [teamData]);

  useEffect(() => {
    const paymentStatus = searchParams.get("payment");
    const sessionId = searchParams.get("session_id");
    if (!paymentStatus) return;

    setActiveTab("billing");

    if (paymentStatus === "success" && sessionId) {
      confirmCheckoutSession({ sessionId })
        .unwrap()
        .then(() => {
          toast.success("Subscription activated successfully!");
        })
        .catch((err: any) => {
          toast.error(
            err?.data?.message || "Could not verify checkout session yet."
          );
        })
        .finally(() => {
          setSearchParams({}, { replace: true });
        });
    } else if (paymentStatus === "cancelled") {
      toast.info("Checkout was cancelled.");
      setSearchParams({}, { replace: true });
    }
  }, [searchParams]);

  const handleInputChange = (field: string, value: string | boolean) => {
    setSettings((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await updateTeamSettings({
        name: settings.teamName,
        category: settings.category,
        description: settings.description,
      }).unwrap();
      toast.success("Settings saved successfully!");
    } catch (error: any) {
      toast.error(
        error?.data?.message || "Failed to save settings. Please try again."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setSettings((prev) => ({ ...prev, logo: url }));
      toast.success("Logo preview updated!");
    }
  };

  const handleUpgrade = async (planId: string) => {
    try {
      const res = await createCheckoutSession({ planId }).unwrap();
      if (res.url) {
        window.location.href = res.url;
      } else {
        toast.error("Failed to obtain Stripe Checkout URL");
      }
    } catch (error: any) {
      toast.error(
        error?.data?.message || "Failed to start Stripe Checkout session"
      );
    }
  };

  const handleCancelSubscription = async () => {
    try {
      const res = await cancelSubscription().unwrap();
      toast.success(res.message);
    } catch (error: any) {
      toast.error(error?.data?.message || "Failed to cancel subscription");
    }
  };

  const plans = plansData?.plans || [];
  const activePlan = subscriptionData?.plan;
  const subscription = subscriptionData?.subscription;
  const invoices = invoicesData?.invoices || [];

  const formatPlanPrice = (cents: number) => {
    return `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
  };

  const formatPlanFeatures = (plan: PlanItem) => {
    const items = [
      `Up to ${plan.maxMembers} team members`,
      plan.maxPosts === -1 ? "Unlimited posts" : `Up to ${plan.maxPosts} posts`,
      `${plan.storageLimitMb} MB storage`,
    ];
    for (const f of plan.features) {
      items.push(f.replace(/_/g, " "));
    }
    return items;
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Team Settings</h1>
        <p className="text-muted-foreground">
          Manage your team's blog configuration, subscription, and preferences
        </p>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={setActiveTab}
        className="space-y-6"
      >
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="branding">Branding</TabsTrigger>
          <TabsTrigger value="billing">Billing</TabsTrigger>
          <TabsTrigger value="danger">Danger Zone</TabsTrigger>
        </TabsList>

        {/* General Settings */}
        <TabsContent value="general" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Basic Information</CardTitle>
              <CardDescription>
                Update your team's basic information and settings
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="teamName">Team Name</Label>
                  <Input
                    id="teamName"
                    value={settings.teamName}
                    onChange={(e) =>
                      handleInputChange("teamName", e.target.value)
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="subdomain">Subdomain</Label>
                  <div className="flex">
                    <Input
                      id="subdomain"
                      value={settings.subdomain}
                      disabled
                      className="rounded-r-none"
                    />
                    <div className="flex items-center px-3 bg-muted border border-l-0 rounded-r-md text-sm text-muted-foreground">
                      .teamblog
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <Label htmlFor="category">Category / Industry</Label>
                <Input
                  id="category"
                  value={settings.category}
                  onChange={(e) =>
                    handleInputChange("category", e.target.value)
                  }
                />
              </div>

              <div>
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={settings.description}
                  onChange={(e) =>
                    handleInputChange("description", e.target.value)
                  }
                  rows={3}
                />
              </div>

              <div>
                <Label>Team Logo</Label>
                <div className="flex items-center space-x-4 mt-2">
                  <div className="w-16 h-16 rounded-lg border-2 border-dashed border-muted-foreground/25 flex items-center justify-center overflow-hidden">
                    {settings.logo ? (
                      <img
                        src={settings.logo || "/placeholder.svg"}
                        alt="Team logo"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Upload className="h-6 w-6 text-muted-foreground" />
                    )}
                  </div>
                  <div className="space-y-2">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      className="hidden"
                      id="logo-upload"
                    />
                    <Button variant="outline" size="sm" asChild>
                      <label htmlFor="logo-upload" className="cursor-pointer">
                        <Upload className="h-4 w-4 mr-2" />
                        Upload Logo
                      </label>
                    </Button>
                    <p className="text-xs text-muted-foreground">
                      PNG, JPG up to 2MB
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Features</CardTitle>
              <CardDescription>
                Configure your blog's features and functionality
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Comments</Label>
                  <p className="text-sm text-muted-foreground">
                    Allow readers to comment on posts
                  </p>
                </div>
                <Switch
                  checked={settings.allowComments}
                  onCheckedChange={(checked) =>
                    handleInputChange("allowComments", checked)
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Analytics</Label>
                  <p className="text-sm text-muted-foreground">
                    Track page views in AWS DynamoDB
                  </p>
                </div>
                <Switch
                  checked={settings.enableAnalytics}
                  onCheckedChange={(checked) =>
                    handleInputChange("enableAnalytics", checked)
                  }
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Branding Settings */}
        <TabsContent value="branding" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Palette className="h-5 w-5 mr-2" />
                Brand Customization
              </CardTitle>
              <CardDescription>
                Customize the look and feel of your blog
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <Label htmlFor="primaryColor">Primary Color</Label>
                <div className="flex items-center space-x-4 mt-2">
                  <Input
                    id="primaryColor"
                    type="color"
                    value={settings.primaryColor}
                    onChange={(e) =>
                      handleInputChange("primaryColor", e.target.value)
                    }
                    className="w-16 h-10 p-1 border rounded"
                  />
                  <Input
                    value={settings.primaryColor}
                    onChange={(e) =>
                      handleInputChange("primaryColor", e.target.value)
                    }
                    placeholder="#3B82F6"
                    className="flex-1"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="customCSS">Custom CSS</Label>
                <Textarea
                  id="customCSS"
                  value={settings.customCSS}
                  onChange={(e) =>
                    handleInputChange("customCSS", e.target.value)
                  }
                  rows={10}
                  className="font-mono text-sm"
                  placeholder="/* Add your custom CSS here */"
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Billing Settings */}
        <TabsContent value="billing" className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <CreditCard className="h-5 w-5" />
                    Subscription & Plans
                  </CardTitle>
                  <CardDescription>
                    Manage your Stripe subscription and billing information
                  </CardDescription>
                </div>
                {subscription && activePlan && activePlan.type !== "FREE" && (
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        subscription.cancelAtPeriodEnd
                          ? "secondary"
                          : "default"
                      }
                    >
                      {subscription.cancelAtPeriodEnd
                        ? "Cancels at period end"
                        : subscription.status}
                    </Badge>
                    {!subscription.cancelAtPeriodEnd && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isCancelling}
                        onClick={handleCancelSubscription}
                      >
                        {isCancelling ? "Cancelling..." : "Cancel Subscription"}
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {isLoadingPlans || isLoadingSubscription ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-3">
                  {plans.map((plan: PlanItem) => {
                    const isCurrent = activePlan?.id === plan.id;
                    const isFree = plan.type === "FREE";
                    return (
                      <Card
                        key={plan.id}
                        className={`relative flex flex-col ${
                          isCurrent ? "border-primary shadow-sm" : ""
                        }`}
                      >
                        {isCurrent && (
                          <div className="absolute -top-2 left-4">
                            <span className="bg-primary text-primary-foreground text-xs px-2 py-1 rounded">
                              Current
                            </span>
                          </div>
                        )}
                        <CardHeader className="text-center">
                          <CardTitle className="text-lg">{plan.name}</CardTitle>
                          <div className="text-2xl font-bold">
                            {formatPlanPrice(plan.priceMonthly)}
                            <span className="text-sm font-normal">/month</span>
                          </div>
                        </CardHeader>
                        <CardContent className="flex-1 flex flex-col justify-between">
                          <ul className="space-y-2 text-sm">
                            {formatPlanFeatures(plan).map((feature, idx) => (
                              <li key={idx} className="flex items-center capitalize">
                                <div className="w-1.5 h-1.5 bg-primary rounded-full mr-2 shrink-0" />
                                {feature}
                              </li>
                            ))}
                          </ul>
                          <Button
                            className="w-full mt-4"
                            variant={isCurrent ? "outline" : "default"}
                            disabled={
                              isCurrent || isFree || isCreatingCheckout
                            }
                            onClick={() => handleUpgrade(plan.id)}
                          >
                            {isCurrent
                              ? "Current Plan"
                              : isFree
                              ? "Default Free Plan"
                              : isCreatingCheckout
                              ? "Redirecting..."
                              : `Upgrade to ${plan.name}`}
                          </Button>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}

              {subscription?.currentPeriodEnd && (
                <p className="text-sm text-muted-foreground">
                  {subscription.cancelAtPeriodEnd
                    ? "Access remains active until "
                    : "Next billing renewal: "}
                  <span className="font-medium text-foreground">
                    {new Date(subscription.currentPeriodEnd).toLocaleDateString()}
                  </span>
                </p>
              )}

              <Separator />

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Invoice History</CardTitle>
                </CardHeader>
                <CardContent>
                  {invoices.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No Stripe invoices yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {invoices.map((invoice: InvoiceItem) => (
                        <div
                          key={invoice.id}
                          className="flex items-center justify-between py-2 border-b last:border-b-0"
                        >
                          <div>
                            <div className="font-medium">
                              {new Date(invoice.date).toLocaleDateString()}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {invoice.planName} Plan
                            </div>
                          </div>
                          <div className="flex items-center gap-4">
                            <div className="text-right">
                              <div className="font-medium">
                                {formatPlanPrice(invoice.amountPaid)}{" "}
                                {invoice.currency?.toUpperCase()}
                              </div>
                              <div className="text-sm text-green-600 capitalize">
                                {invoice.status}
                              </div>
                            </div>
                            {invoice.hostedInvoiceUrl && (
                              <Button variant="ghost" size="sm" asChild>
                                <a
                                  href={invoice.hostedInvoiceUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  <ExternalLink className="h-4 w-4" />
                                </a>
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Danger Zone */}
        <TabsContent value="danger" className="space-y-6">
          <Card className="border-destructive">
            <CardHeader>
              <CardTitle className="flex items-center text-destructive">
                <AlertTriangle className="h-5 w-5 mr-2" />
                Danger Zone
              </CardTitle>
              <CardDescription>
                Irreversible and destructive actions. Please proceed with
                caution.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="p-4 border border-destructive/20 rounded-lg bg-destructive/5">
                <h3 className="font-semibold text-destructive mb-2">
                  Delete Team
                </h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Once you delete your team, there is no going back. This will
                  permanently delete your team, all posts, comments, and remove
                  all team members.
                </p>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive">
                      <Trash2 className="h-4 w-4 mr-2" />
                      Delete Team
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>
                        Are you absolutely sure?
                      </AlertDialogTitle>
                      <AlertDialogDescription>
                        Team deletion is disabled in local/preview mode to
                        prevent accidental data loss.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                        Understood
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {activeTab !== "billing" && activeTab !== "danger" && (
        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                Save Changes
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}
