import { type SavingsGoal, type Account } from "@shared/schema";
import { GoalCard, goalSavedAmount } from "./goal-card";
import { Target } from "lucide-react";
import { formatCurrency } from "@/lib/formatters";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function GoalsSection({
  goals,
  accounts,
  getAccount,
}: {
  goals: SavingsGoal[];
  accounts: Account[];
  getAccount: (id: string | null | undefined) => Account | undefined;
}) {
  const activeGoals = goals.filter((g) => g.isActive);
  const displayGoals = activeGoals.length > 0 ? activeGoals : goals;

  const totalTarget = displayGoals.reduce((sum, g) => sum + (parseFloat(g.targetAmount as string) || 0), 0);
  const totalSaved = displayGoals.reduce((sum, g) => sum + goalSavedAmount(g, getAccount(g.accountId)), 0);
  const fundedCount = displayGoals.filter((g) => {
    const target = parseFloat(g.targetAmount as string) || 0;
    return target > 0 && goalSavedAmount(g, getAccount(g.accountId)) >= target;
  }).length;

  if (goals.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-10 text-center space-y-2">
        <Target className="h-8 w-8 mx-auto text-muted-foreground" />
        <h3 className="font-semibold">No savings goals yet</h3>
        <p className="text-sm text-muted-foreground max-w-sm mx-auto">
          Create a goal for a trip, large purchase, or anything you&apos;re saving toward.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Goal targets</CardDescription>
            <CardTitle className="text-xl tabular-nums" data-testid="text-goals-target-total">
              {formatCurrency(totalTarget)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">{displayGoals.length} goals</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Saved toward goals</CardDescription>
            <CardTitle className="text-xl tabular-nums text-sky-600 dark:text-sky-400" data-testid="text-goals-saved-total">
              {formatCurrency(totalSaved)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {totalTarget > 0 ? `${Math.min(100, Math.round((totalSaved / totalTarget) * 100))}% of total` : "—"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Fully funded</CardDescription>
            <CardTitle className="text-xl tabular-nums text-green-600 dark:text-green-400" data-testid="text-goals-funded-count">
              {fundedCount}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">of {displayGoals.length}</p>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-3">
        {displayGoals.map((goal) => (
          <GoalCard
            key={goal.id}
            goal={goal}
            account={getAccount(goal.accountId)}
            accounts={accounts}
          />
        ))}
      </div>
    </div>
  );
}
