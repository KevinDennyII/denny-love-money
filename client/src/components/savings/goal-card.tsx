import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { CheckCircle2, Pencil, Plane, ShoppingBag, Target } from "lucide-react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { type SavingsGoal, type InsertSavingsGoal, type Account } from "@shared/schema";
import { GOAL_CATEGORIES, savingsGoalFormSchema, type SavingsGoalFormValues } from "./schemas";
import { formatCurrency } from "@/lib/formatters";
import { accountAvailableBalance, accountReservedBalance } from "@/lib/accounts";
import { motion } from "framer-motion";

function goalSavedAmount(goal: SavingsGoal, account?: Account): number {
  if (goal.useAccountBalance && account) {
    return accountAvailableBalance(account);
  }
  return Math.max(0, parseFloat(goal.currentAmount as string) || 0);
}

function CategoryIcon({ category }: { category: string }) {
  if (category === "trip") return <Plane className="h-5 w-5 text-sky-600 dark:text-sky-400" />;
  if (category === "purchase") return <ShoppingBag className="h-5 w-5 text-violet-600 dark:text-violet-400" />;
  return <Target className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />;
}

function categoryIconBg(category: string) {
  if (category === "trip") return "bg-sky-100 dark:bg-sky-950";
  if (category === "purchase") return "bg-violet-100 dark:bg-violet-950";
  return "bg-emerald-100 dark:bg-emerald-950";
}

function EditGoalDialog({
  goal,
  accounts,
  onClose,
}: {
  goal: SavingsGoal;
  accounts: Account[];
  onClose: () => void;
}) {
  const { toast } = useToast();
  const { readOnly } = useAuth();

  const form = useForm<SavingsGoalFormValues>({
    resolver: zodResolver(savingsGoalFormSchema),
    defaultValues: {
      name: goal.name,
      targetAmount: goal.targetAmount?.toString() || "0",
      currentAmount: goal.currentAmount?.toString() || "0",
      accountId: goal.accountId || "",
      useAccountBalance: goal.useAccountBalance,
      category: (goal.category as "trip" | "purchase" | "other") || "trip",
      targetDate: goal.targetDate || "",
      isAnnual: goal.isAnnual,
      notes: goal.notes || "",
      isActive: goal.isActive,
    },
  });

  const linkedAccountId = form.watch("accountId");
  const useAccountBalance = form.watch("useAccountBalance");
  const trackFromAccount = !!linkedAccountId && !!useAccountBalance;
  const linkedAccount = accounts.find((a) => a.id === linkedAccountId);
  const linkedAvailable = linkedAccount ? accountAvailableBalance(linkedAccount) : 0;
  const linkedReserved = linkedAccount ? accountReservedBalance(linkedAccount) : 0;

  const updateMutation = useMutation({
    mutationFn: async (data: Partial<InsertSavingsGoal>) => {
      return apiRequest("PATCH", `/api/savings-goals/${goal.id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/savings-goals"] });
      toast({
        title: "Goal updated",
        description: "Your savings goal has been updated.",
      });
      onClose();
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update goal. Please try again.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("DELETE", `/api/savings-goals/${goal.id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/savings-goals"] });
      toast({
        title: "Goal deleted",
        description: "Your savings goal has been removed.",
      });
      onClose();
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete goal. Please try again.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: SavingsGoalFormValues) => {
    updateMutation.mutate({
      ...data,
      currentAmount: data.currentAmount || "0",
    } as InsertSavingsGoal);
  };

  return (
    <DialogContent className="max-w-md">
      <DialogHeader>
        <DialogTitle>Edit Savings Goal</DialogTitle>
        <DialogDescription>Update target, progress, or funding account.</DialogDescription>
      </DialogHeader>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Name</FormLabel>
                <FormControl>
                  <Input {...field} data-testid="input-edit-goal-name" disabled={readOnly} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="grid grid-cols-2 gap-3">
            <FormField
              control={form.control}
              name="targetAmount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Target</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" {...field} data-testid="input-edit-goal-target" disabled={readOnly} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="currentAmount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Saved so far</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="0.01"
                      {...field}
                      value={trackFromAccount ? String(linkedAvailable) : field.value || ""}
                      data-testid="input-edit-goal-current"
                      disabled={readOnly || trackFromAccount}
                    />
                  </FormControl>
                  {trackFromAccount ? (
                    <FormDescription>
                      Available after keep-open minimum
                      {linkedReserved > 0
                        ? ` (${formatCurrency(linkedReserved)} reserved of ${formatCurrency(parseFloat(String(linkedAccount?.currentBalance ?? "0")) || 0)} balance)`
                        : ""}
                    </FormDescription>
                  ) : null}
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <FormField
            control={form.control}
            name="category"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Category</FormLabel>
                <Select onValueChange={field.onChange} value={field.value} disabled={readOnly}>
                  <FormControl>
                    <SelectTrigger data-testid="select-edit-goal-category">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {GOAL_CATEGORIES.map((cat) => (
                      <SelectItem key={cat.value} value={cat.value}>
                        {cat.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="accountId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Funding account</FormLabel>
                <Select
                  onValueChange={(v) => {
                    const next = v === "__none__" ? "" : v;
                    field.onChange(next);
                    if (!next) form.setValue("useAccountBalance", false);
                  }}
                  value={field.value || "__none__"}
                  disabled={readOnly}
                >
                  <FormControl>
                    <SelectTrigger data-testid="select-edit-goal-account">
                      <SelectValue placeholder="Optional" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="__none__">None</SelectItem>
                    {accounts.filter((a) => a.isActive).map((account) => (
                      <SelectItem key={account.id} value={account.id}>
                        {account.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormDescription>Optional funding source for this goal</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          {linkedAccountId ? (
            <FormField
              control={form.control}
              name="useAccountBalance"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-lg border p-3">
                  <div className="space-y-0.5 pr-3">
                    <FormLabel>Use account balance</FormLabel>
                    <FormDescription>
                      Track progress from the linked account instead of a manual amount
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={!!field.value}
                      onCheckedChange={field.onChange}
                      disabled={readOnly}
                      data-testid="switch-edit-goal-use-balance"
                    />
                  </FormControl>
                </FormItem>
              )}
            />
          ) : null}
          <FormField
            control={form.control}
            name="targetDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Target date</FormLabel>
                <FormControl>
                  <Input type="date" {...field} value={field.value || ""} data-testid="input-edit-goal-date" disabled={readOnly} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="isAnnual"
            render={({ field }) => (
              <FormItem className="flex items-center justify-between rounded-lg border p-3">
                <FormLabel>Annual goal</FormLabel>
                <FormControl>
                  <Switch
                    checked={!!field.value}
                    onCheckedChange={field.onChange}
                    disabled={readOnly}
                    data-testid="switch-edit-goal-annual"
                  />
                </FormControl>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="notes"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Notes</FormLabel>
                <FormControl>
                  <Textarea {...field} value={field.value || ""} data-testid="input-edit-goal-notes" disabled={readOnly} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <DialogFooter className="flex justify-between gap-2">
            {!readOnly && (
              <Button
                type="button"
                variant="destructive"
                onClick={() => deleteMutation.mutate()}
                disabled={deleteMutation.isPending}
                data-testid="button-delete-goal"
              >
                {deleteMutation.isPending ? "Deleting..." : "Delete"}
              </Button>
            )}
            <Button type="submit" disabled={updateMutation.isPending || readOnly} data-testid="button-save-goal">
              {updateMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </form>
      </Form>
    </DialogContent>
  );
}

export function GoalCard({
  goal,
  account,
  accounts,
}: {
  goal: SavingsGoal;
  account?: Account;
  accounts: Account[];
}) {
  const { readOnly } = useAuth();
  const [editOpen, setEditOpen] = useState(false);

  const target = parseFloat(goal.targetAmount as string) || 0;
  const saved = goalSavedAmount(goal, account);
  const remaining = Math.max(0, target - saved);
  const progressPct = target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0;
  const met = saved >= target && target > 0;
  const categoryLabel = GOAL_CATEGORIES.find((c) => c.value === goal.category)?.label || goal.category;

  return (
    <motion.div layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      <div
        className={`rounded-lg border bg-card p-4 shadow-sm hover:shadow-md transition-all ${met ? "border-green-500/40" : ""}`}
        data-testid={`card-goal-${goal.id}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${categoryIconBg(goal.category)}`}>
              <CategoryIcon category={goal.category} />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold text-lg truncate">{goal.name}</h3>
                {goal.isAnnual ? <Badge variant="secondary">Annual</Badge> : null}
                <Badge variant="outline">{categoryLabel}</Badge>
                {!goal.isActive ? <Badge variant="destructive">Inactive</Badge> : null}
                {met ? (
                  <Badge variant="secondary" className="gap-1 bg-green-500/15 text-green-700 dark:text-green-300">
                    <CheckCircle2 className="h-3 w-3" />
                    Funded
                  </Badge>
                ) : null}
              </div>
              {account ? (
                <p className="text-sm text-muted-foreground truncate">
                  Funded via {account.name}
                  {account.institution ? ` · ${account.institution}` : ""}
                  {goal.useAccountBalance ? " · available balance tracks progress" : ""}
                </p>
              ) : null}
              {goal.useAccountBalance && account && accountReservedBalance(account) > 0 ? (
                <p className="text-xs text-muted-foreground">
                  Bank shows {formatCurrency(parseFloat(String(account.currentBalance ?? "0")) || 0)};{" "}
                  {formatCurrency(accountReservedBalance(account))} reserved to keep account open
                </p>
              ) : null}
              {goal.targetDate ? (
                <p className="text-xs text-muted-foreground">
                  Target{" "}
                  {new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(
                    new Date(goal.targetDate + "T12:00:00"),
                  )}
                </p>
              ) : null}
            </div>
          </div>
          {!readOnly && (
            <Button
              size="icon"
              variant="ghost"
              className="h-9 w-9 shrink-0 text-muted-foreground"
              onClick={() => setEditOpen(true)}
              data-testid={`button-edit-goal-${goal.id}`}
            >
              <Pencil className="h-4 w-4" />
            </Button>
          )}
        </div>

        <div className="mt-4 space-y-2">
          <div className="flex items-end justify-between gap-2">
            <div>
              <p className={`text-xl font-bold tabular-nums ${met ? "text-green-600 dark:text-green-400" : ""}`}>
                {formatCurrency(saved)}
              </p>
              <p className="text-xs text-muted-foreground">of {formatCurrency(target)}</p>
            </div>
            <p className="text-sm text-muted-foreground tabular-nums">
              {met ? "Goal reached" : `${formatCurrency(remaining)} to go`}
            </p>
          </div>
          <Progress
            value={progressPct}
            indicatorClassName={met ? "bg-green-500" : "bg-sky-500"}
            data-testid={`progress-goal-${goal.id}`}
          />
          <p className="text-xs text-muted-foreground text-right">{progressPct}%</p>
        </div>
      </div>
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <EditGoalDialog goal={goal} accounts={accounts} onClose={() => setEditOpen(false)} />
      </Dialog>
    </motion.div>
  );
}

export { goalSavedAmount };
