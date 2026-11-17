import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { 
  insertAccountSchema, 
  insertIncomeSchema, 
  insertSavingsAllocationSchema,
  insertSavingsGoalSchema,
  insertExpenseSchema, 
  insertDebtSchema, 
  insertMedicalBillSchema, 
  insertHsaPaybackSchema, 
  insertAssetSchema, 
  insertUserSchema 
} from "@shared/schema";
import { ZodError } from "zod";
import { fromZodError } from "zod-validation-error";
import bcrypt from "bcryptjs";
import { fetchApprovedPrivacyTransactions, mapPrivacyTransaction, isPrivacyApiTransaction, verifyPrivacyWebhookHmac } from "./privacy";
import { syncRecentPrivacyTransactions } from "./privacy-auto-sync";
import { isBanksyncConfigured } from "./banksync";
import {
  getBanksyncSyncStatus,
  getEmergencySavingsStatus,
  syncBanksyncBalances,
} from "./banksync-sync";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // Error handler helper
  const handleError = (res: any, error: unknown) => {
    if (error instanceof ZodError) {
      const validationError = fromZodError(error);
      return res.status(400).json({ error: validationError.message });
    }
    console.error(error);
    const message =
      error instanceof Error && error.message
        ? error.message
        : "Internal server error";
    // Surface actionable Privacy/config errors without a generic 500 blanket
    const isConfigOrUpstream =
      typeof message === "string" &&
      (message.includes("PRIVACY_API_KEY") ||
        message.includes("Privacy API") ||
        message.startsWith("Privacy API error") ||
        message.includes("BANKSYNC_API_KEY") ||
        message.includes("BankSync API"));
    return res.status(isConfigOrUpstream ? 502 : 500).json({ error: message });
  };

  // ==================== AUTH ====================
  app.post("/api/login", async (req, res) => {
    try {
      const { username, password } = req.body;
      if (!username || !password) {
        return res.status(400).json({ error: "Username and password are required" });
      }

      const user = await storage.getUserByUsername(username);
      if (!user) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const passwordMatch = await bcrypt.compare(password, user.password_hash);

      if (passwordMatch) {
        // Don't send the password hash to the client
        const { password_hash, ...userWithoutPassword } = user;
        res.json({ success: true, user: userWithoutPassword });
      } else {
        res.status(401).json({ error: "Invalid credentials" });
      }
    } catch (error) {
      handleError(res, error);
    }
  });

  // ==================== HEALTH CHECK ====================
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // ==================== ACCOUNTS ====================
  app.get("/api/accounts", async (req, res) => {
    try {
      const accounts = await storage.getAccounts();
      res.json(accounts);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.get("/api/accounts/:id", async (req, res) => {
    try {
      const account = await storage.getAccount(req.params.id);
      if (!account) {
        return res.status(404).json({ error: "Account not found" });
      }
      res.json(account);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.post("/api/accounts", async (req, res) => {
    try {
      const data = insertAccountSchema.parse(req.body);
      const account = await storage.createAccount(data);
      res.status(201).json(account);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.patch("/api/accounts/:id", async (req, res) => {
    try {
      const data = insertAccountSchema.partial().parse(req.body);
      const account = await storage.updateAccount(req.params.id, data);
      if (!account) {
        return res.status(404).json({ error: "Account not found" });
      }
      res.json(account);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.delete("/api/accounts/:id", async (req, res) => {
    try {
      const deleted = await storage.deleteAccount(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Account not found" });
      }
      res.status(204).send();
    } catch (error) {
      handleError(res, error);
    }
  });

  // ==================== INCOMES ====================
  app.get("/api/incomes", async (req, res) => {
    try {
      const incomes = await storage.getIncomes();
      res.json(incomes);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.post("/api/incomes", async (req, res) => {
    try {
      const data = insertIncomeSchema.parse(req.body);
      const income = await storage.createIncome(data);
      res.status(201).json(income);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.patch("/api/incomes/:id", async (req, res) => {
    try {
      const data = insertIncomeSchema.partial().parse(req.body);
      const income = await storage.updateIncome(req.params.id, data);
      if (!income) {
        return res.status(404).json({ error: "Income not found" });
      }
      res.json(income);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.delete("/api/incomes/:id", async (req, res) => {
    try {
      const deleted = await storage.deleteIncome(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Income not found" });
      }
      res.status(204).send();
    } catch (error) {
      handleError(res, error);
    }
  });

  // ==================== SAVINGS ALLOCATIONS ====================
  app.get("/api/savings-allocations", async (req, res) => {
    try {
      const allocations = await storage.getSavingsAllocations();
      res.json(allocations);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.post("/api/savings-allocations", async (req, res) => {
    try {
      const data = insertSavingsAllocationSchema.parse(req.body);
      const allocation = await storage.createSavingsAllocation(data);
      res.status(201).json(allocation);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.patch("/api/savings-allocations/:id", async (req, res) => {
    try {
      const data = insertSavingsAllocationSchema.partial().parse(req.body);
      const allocation = await storage.updateSavingsAllocation(req.params.id, data);
      if (!allocation) {
        return res.status(404).json({ error: "Savings allocation not found" });
      }
      res.json(allocation);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.delete("/api/savings-allocations/:id", async (req, res) => {
    try {
      const deleted = await storage.deleteSavingsAllocation(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Savings allocation not found" });
      }
      res.status(204).send();
    } catch (error) {
      handleError(res, error);
    }
  });

  // ==================== SAVINGS GOALS ====================
  app.get("/api/savings-goals", async (req, res) => {
    try {
      const goals = await storage.getSavingsGoals();
      res.json(goals);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.post("/api/savings-goals", async (req, res) => {
    try {
      const data = insertSavingsGoalSchema.parse(req.body);
      const goal = await storage.createSavingsGoal(data);
      res.status(201).json(goal);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.patch("/api/savings-goals/:id", async (req, res) => {
    try {
      const data = insertSavingsGoalSchema.partial().parse(req.body);
      const goal = await storage.updateSavingsGoal(req.params.id, data);
      if (!goal) {
        return res.status(404).json({ error: "Savings goal not found" });
      }
      res.json(goal);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.delete("/api/savings-goals/:id", async (req, res) => {
    try {
      const deleted = await storage.deleteSavingsGoal(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Savings goal not found" });
      }
      res.status(204).send();
    } catch (error) {
      handleError(res, error);
    }
  });

  // ==================== EXPENSES ====================
  app.get("/api/expenses", async (req, res) => {
    try {
      const expenses = await storage.getExpenses();
      res.json(expenses);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.post("/api/expenses", async (req, res) => {
    try {
      const data = insertExpenseSchema.parse(req.body);
      const expense = await storage.createExpense(data);
      res.status(201).json(expense);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.patch("/api/expenses/:id", async (req, res) => {
    try {
      const data = insertExpenseSchema.partial().parse(req.body);
      const expense = await storage.updateExpense(req.params.id, data);
      if (!expense) {
        return res.status(404).json({ error: "Expense not found" });
      }
      res.json(expense);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.delete("/api/expenses/:id", async (req, res) => {
    try {
      const deleted = await storage.deleteExpense(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Expense not found" });
      }
      res.status(204).send();
    } catch (error) {
      handleError(res, error);
    }
  });

  // ==================== DEBTS ====================
  app.get("/api/debts", async (req, res) => {
    try {
      const debts = await storage.getDebts();
      res.json(debts);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.post("/api/debts", async (req, res) => {
    try {
      const data = insertDebtSchema.parse(req.body);
      const debt = await storage.createDebt(data);
      res.status(201).json(debt);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.patch("/api/debts/:id", async (req, res) => {
    try {
      const data = insertDebtSchema.partial().parse(req.body);
      const debt = await storage.updateDebt(req.params.id, data);
      if (!debt) {
        return res.status(404).json({ error: "Debt not found" });
      }
      res.json(debt);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.delete("/api/debts/:id", async (req, res) => {
    try {
      const deleted = await storage.deleteDebt(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Debt not found" });
      }
      res.status(204).send();
    } catch (error) {
      handleError(res, error);
    }
  });

  // ==================== MEDICAL BILLS ====================
  app.get("/api/medical-bills", async (req, res) => {
    try {
      const bills = await storage.getMedicalBills();
      res.json(bills);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.post("/api/medical-bills", async (req, res) => {
    try {
      const data = insertMedicalBillSchema.parse(req.body);
      const bill = await storage.createMedicalBill(data);
      res.status(201).json(bill);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.patch("/api/medical-bills/:id", async (req, res) => {
    try {
      const data = insertMedicalBillSchema.partial().parse(req.body);
      const bill = await storage.updateMedicalBill(req.params.id, data);
      if (!bill) {
        return res.status(404).json({ error: "Medical bill not found" });
      }
      res.json(bill);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.delete("/api/medical-bills/:id", async (req, res) => {
    try {
      const deleted = await storage.deleteMedicalBill(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Medical bill not found" });
      }
      res.status(204).send();
    } catch (error) {
      handleError(res, error);
    }
  });

  // ==================== HSA PAYBACKS ====================
  app.get("/api/hsa-paybacks", async (req, res) => {
    try {
      const paybacks = await storage.getHsaPaybacks();
      res.json(paybacks);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.post("/api/hsa-paybacks", async (req, res) => {
    try {
      const data = insertHsaPaybackSchema.parse(req.body);
      const payback = await storage.createHsaPayback(data);
      res.status(201).json(payback);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.patch("/api/hsa-paybacks/:id", async (req, res) => {
    try {
      const data = insertHsaPaybackSchema.partial().parse(req.body);
      const payback = await storage.updateHsaPayback(req.params.id, data);
      if (!payback) {
        return res.status(404).json({ error: "HSA payback not found" });
      }
      res.json(payback);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.delete("/api/hsa-paybacks/:id", async (req, res) => {
    try {
      const deleted = await storage.deleteHsaPayback(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "HSA payback not found" });
      }
      res.status(204).send();
    } catch (error) {
      handleError(res, error);
    }
  });

  // ==================== ASSETS ====================
  app.get("/api/assets", async (req, res) => {
    try {
      const assets = await storage.getAssets();
      res.json(assets);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.post("/api/assets", async (req, res) => {
    try {
      const data = insertAssetSchema.parse(req.body);
      const asset = await storage.createAsset(data);
      res.status(201).json(asset);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.patch("/api/assets/:id", async (req, res) => {
    try {
      const data = insertAssetSchema.partial().parse(req.body);
      const asset = await storage.updateAsset(req.params.id, data);
      if (!asset) {
        return res.status(404).json({ error: "Asset not found" });
      }
      res.json(asset);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.delete("/api/assets/:id", async (req, res) => {
    try {
      const deleted = await storage.deleteAsset(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Asset not found" });
      }
      res.status(204).send();
    } catch (error) {
      handleError(res, error);
    }
  });

  // ==================== USERS ====================
  app.get("/api/users", async (req, res) => {
    try {
      const users = await storage.getUsers();
      res.json(users);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.get("/api/users/:id", async (req, res) => {
    try {
      const user = await storage.getUser(parseInt(req.params.id));
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      res.json(user);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.post("/api/users", async (req, res) => {
    try {
      const data = insertUserSchema.parse(req.body);
      const user = await storage.createUser(data);
      res.status(201).json(user);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.patch("/api/users/:id", async (req, res) => {
    try {
      const data = insertUserSchema.partial().parse(req.body);
      const user = await storage.updateUser(parseInt(req.params.id), data);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      res.json(user);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.delete("/api/users/:id", async (req, res) => {
    try {
      const deleted = await storage.deleteUser(parseInt(req.params.id));
      if (!deleted) {
        return res.status(404).json({ error: "User not found" });
      }
      res.status(204).send();
    } catch (error) {
      handleError(res, error);
    }
  });

  // ==================== PRIVACY TRANSACTIONS ====================
  app.get("/api/privacy/transactions", async (req, res) => {
    try {
      const rawLimit = req.query.limit;
      const parsedLimit =
        rawLimit === "all"
          ? undefined
          : Math.min(
              Math.max(parseInt(String(rawLimit ?? "200"), 10) || 200, 1),
              1000,
            );

      const [transactions, total] = await Promise.all([
        storage.getPrivacyTransactions({ limit: parsedLimit }),
        storage.countPrivacyTransactions(),
      ]);

      res.json({
        transactions,
        total,
        limit: parsedLimit ?? total,
      });
    } catch (error) {
      handleError(res, error);
    }
  });

  app.post("/api/privacy/sync", async (req, res) => {
    try {
      if (!process.env.PRIVACY_API_KEY?.trim()) {
        return res.status(503).json({ error: "Privacy API key is not configured" });
      }

      const mode = String(req.query.mode ?? req.body?.mode ?? "full");
      if (mode === "recent") {
        const days = Number(req.query.days ?? req.body?.days ?? 7);
        const result = await syncRecentPrivacyTransactions(Number.isFinite(days) ? days : 7);
        return res.json({
          success: true,
          mode: "recent",
          ...result,
        });
      }

      const remote = await fetchApprovedPrivacyTransactions();
      const mapped = remote.map(mapPrivacyTransaction);
      const upserted = await storage.upsertPrivacyTransactions(mapped);

      res.json({
        success: true,
        mode: "full",
        fetched: remote.length,
        upserted,
      });
    } catch (error) {
      handleError(res, error);
    }
  });

  // Privacy.com transaction webhooks (Enable in Privacy account settings)
  // URL example: https://your-replit-app.replit.app/api/privacy/webhook
  app.post("/api/privacy/webhook", async (req, res) => {
    try {
      const payload = req.body;
      const hmacHeader =
        (req.get("X-Privacy-HMAC") || req.get("x-privacy-hmac") || undefined) ?? undefined;
      const skipHmac = process.env.PRIVACY_WEBHOOK_SKIP_HMAC === "true";

      if (!skipHmac && !verifyPrivacyWebhookHmac(payload, hmacHeader, req.rawBody as Buffer | undefined)) {
        console.warn("Privacy webhook rejected: invalid HMAC");
        // Still 200 for unknown attackers would hide failures; Privacy retries on non-200.
        return res.status(401).json({ error: "Invalid webhook signature" });
      }

      if (!isPrivacyApiTransaction(payload)) {
        // ACK malformed to avoid infinite retry storms for unexpected shapes we can't store
        console.warn("Privacy webhook: unrecognized payload shape");
        return res.status(200).json({ ok: true, ignored: true });
      }

      // Keep DB aligned with the approved feed used by Sync
      if (payload.result && payload.result !== "APPROVED") {
        return res.status(200).json({ ok: true, ignored: true, reason: "not_approved" });
      }

      await storage.upsertPrivacyTransactions([mapPrivacyTransaction(payload)]);
      return res.status(200).json({ ok: true });
    } catch (error) {
      console.error("Privacy webhook error:", error);
      // Non-200 triggers Privacy retry with backoff
      return res.status(500).json({ error: "Webhook processing failed" });
    }
  });

  // ==================== BANKSYNC (USAA) ====================
  app.get("/api/banksync/status", async (_req, res) => {
    try {
      res.json(getBanksyncSyncStatus());
    } catch (error) {
      handleError(res, error);
    }
  });

  app.get("/api/banksync/emergency", async (_req, res) => {
    try {
      res.json(await getEmergencySavingsStatus());
    } catch (error) {
      handleError(res, error);
    }
  });

  app.post("/api/banksync/sync", async (_req, res) => {
    try {
      if (!isBanksyncConfigured()) {
        return res.status(503).json({ error: "BankSync API key is not configured" });
      }
      const result = await syncBanksyncBalances();
      res.json({ success: true, ...result });
    } catch (error) {
      handleError(res, error);
    }
  });

  return httpServer;
}
