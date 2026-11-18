import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Building2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { type Account, type InsertAccount } from "@shared/schema";
import { formatCurrency } from "@/lib/formatters";
import { accountAvailableBalance, accountReservedBalance } from "@/lib/accounts";
import { OwnerBadge } from "@/components/owner-badge";
import { LiveBadge } from "@/components/live-badge";
import { accountFormSchema, type AccountFormValues, accountTypeIcons, accountTypeLabels } from "./schemas";

export type AccountDisplay = Account & { isDebt?: boolean; isLiveSynced?: boolean };

export function isLiveSyncedAccount(account: AccountDisplay): boolean {
  if (account.isLiveSynced) return true;
  const notes = (account.notes ?? "").toLowerCase();
  if (notes.includes("banksync") || notes.includes("synced from")) return true;
  const institution = (account.institution ?? "").toLowerCase();
  return (
    institution.includes("usaa") ||
    institution.includes("chime") ||
    institution.includes("schwab") ||
    institution.includes("navy")
  );
}

export function EditAccountDialog({ account, onClose }: { account: Account; onClose: () => void }) {
  const { toast } = useToast();

  const form = useForm<AccountFormValues>({
    resolver: zodResolver(accountFormSchema),
    defaultValues: {
      name: account.name,
      institution: account.institution,
      accountNumber: account.accountNumber || "",
      accountType: account.accountType,
      monthlyAllocation: account.monthlyAllocation?.toString() || "0",
      currentBalance: account.currentBalance?.toString() || "0",
      reservedBalance: account.reservedBalance?.toString() || "0",
      owner: account.owner,
      notes: account.notes || "",
      isActive: account.isActive,
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: Partial<InsertAccount>) => {
      return apiRequest('PATCH', `/api/accounts/${account.id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/accounts'] });
      queryClient.invalidateQueries({ queryKey: ['/api/incomes'] });
      toast({
        title: "Account updated",
        description: "Your account has been updated successfully.",
      });
      onClose();
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update account. Please try again.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      return apiRequest('DELETE', `/api/accounts/${account.id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/accounts'] });
      queryClient.invalidateQueries({ queryKey: ['/api/incomes'] });
      queryClient.invalidateQueries({ queryKey: ['/api/savings-allocations'] });
      toast({
        title: "Account deleted",
        description: "Your account has been removed.",
      });
      onClose();
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete account. Please try again.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: AccountFormValues) => {
    updateMutation.mutate(data as InsertAccount);
  };

  return (
    <DialogContent className="max-w-md">
      <DialogHeader>
        <DialogTitle>Edit Account</DialogTitle>
        <DialogDescription>
          Update monthly contribution and balance details.
        </DialogDescription>
      </DialogHeader>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Account Name</FormLabel>
                <FormControl>
                  <Input placeholder="e.g., USAA Checking" {...field} data-testid="input-edit-account-name" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="institution"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Institution</FormLabel>
                <FormControl>
                  <Input placeholder="e.g., USAA, Navy Federal" {...field} data-testid="input-edit-institution" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="grid grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="accountType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Account Type</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger data-testid="select-edit-account-type">
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="checking">Checking</SelectItem>
                      <SelectItem value="savings">Savings</SelectItem>
                      <SelectItem value="investment">Investment</SelectItem>
                      <SelectItem value="loan">Loan</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="owner"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Owner</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger data-testid="select-edit-owner">
                        <SelectValue placeholder="Select owner" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="Kevin">HB (Kevin)</SelectItem>
                      <SelectItem value="Jamie">SC (Jamie)</SelectItem>
                      <SelectItem value="Joint">Joint</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="monthlyAllocation"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Monthly Contribution</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" placeholder="0.00" {...field} data-testid="input-edit-monthly-allocation" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="currentBalance"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Current Balance</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" placeholder="0.00" {...field} data-testid="input-edit-balance" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <FormField
            control={form.control}
            name="reservedBalance"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Reserved (keep-open min)</FormLabel>
                <FormControl>
                  <Input type="number" step="0.01" placeholder="0.00" {...field} data-testid="input-edit-reserved" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="accountNumber"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Account Number</FormLabel>
                <FormControl>
                  <Input placeholder="Last 4 digits" {...field} value={field.value || ""} data-testid="input-edit-account-number" />
                </FormControl>
                <FormMessage />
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
                  <Textarea placeholder="Optional notes about this account" {...field} value={field.value || ""} data-testid="input-edit-notes" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <DialogFooter className="flex justify-between gap-2">
            <Button 
              type="button" 
              variant="destructive" 
              onClick={() => deleteMutation.mutate()}
              disabled={deleteMutation.isPending}
              data-testid="button-delete-account"
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </Button>
            <Button type="submit" disabled={updateMutation.isPending} data-testid="button-save-account">
              {updateMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </form>
      </Form>
    </DialogContent>
  );
}

type AccountCardProps = {
  account: AccountDisplay;
  /** monthly = planned contribution; balance = live/current total */
  mode?: "monthly" | "balance";
};

export function AccountCard({ account, mode = "balance" }: AccountCardProps) {
  const { readOnly } = useAuth();
  const [editOpen, setEditOpen] = useState(false);
  const Icon = accountTypeIcons[account.accountType] || Building2;
  const reserved = accountReservedBalance(account);
  const amount =
    mode === "monthly"
      ? parseFloat(String(account.monthlyAllocation ?? "0"))
      : parseFloat(String(account.currentBalance ?? "0"));
  const available = mode === "balance" ? accountAvailableBalance(account) : amount;
  const isNegative = mode === "balance" && (amount < 0 || account.accountType === "credit" || account.accountType === "loan");
  const live = mode === "balance" && isLiveSyncedAccount(account);

  return (
    <>
      <div 
        className="group flex flex-col sm:flex-row items-center justify-between p-4 rounded-lg border bg-card text-card-foreground shadow-sm hover:shadow-md transition-all"
        data-testid={`card-account-${account.id}${mode === "monthly" ? "-monthly" : "-balance"}`}
      >
        <div className="flex items-center gap-4 w-full sm:w-auto mb-4 sm:mb-0">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-muted">
            <Icon className="h-6 w-6 text-muted-foreground" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <h3 className="font-semibold text-lg truncate">{account.name}</h3>
              <OwnerBadge owner={account.owner} variant={account.owner === 'Kevin' ? 'default' : account.owner === 'Jamie' ? 'secondary' : 'outline'} />
              {live && <LiveBadge />}
              {!account.isActive && (
                <Badge variant="destructive">Inactive</Badge>
              )}
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>{account.institution}</span>
              {account.accountNumber && (
                <>
                  <span>•</span>
                  <span>****{account.accountNumber.slice(-4)}</span>
                </>
              )}
            </div>
            {mode === "balance" && account.lastUpdated && (
              <div className="text-xs text-muted-foreground mt-1">
                Updated: {new Date(account.lastUpdated).toLocaleDateString()} {new Date(account.lastUpdated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-6 w-full sm:w-auto">
          <div className="text-right">
             <div className={`text-xl font-bold ${isNegative ? 'text-red-500' : 'text-green-500'}`}>
              {formatCurrency(Math.abs(amount))}
              {mode === "monthly" ? (
                <span className="text-sm font-normal text-muted-foreground">/mo</span>
              ) : null}
            </div>
            {mode === "balance" && reserved > 0 ? (
              <p className="text-xs text-muted-foreground mt-0.5">
                Available {formatCurrency(available)} · {formatCurrency(reserved)} reserved
              </p>
            ) : null}
            <Badge variant="outline" className="mt-1">
                {mode === "monthly" ? "Monthly" : accountTypeLabels[account.accountType]}
            </Badge>
          </div>
          
          {!readOnly && (
            <Button 
              size="icon" 
              variant="ghost" 
              className="h-10 w-10 text-muted-foreground hover:text-foreground"
              onClick={() => setEditOpen(true)}
              data-testid={`button-edit-account-${account.id}`}
              disabled={account.isDebt}
            >
              <Pencil className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <EditAccountDialog account={account} onClose={() => setEditOpen(false)} />
      </Dialog>
    </>
  );
}
