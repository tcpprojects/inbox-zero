import { NextResponse } from "next/server";
import { z } from "zod";
import { SnoozedThreadStatus } from "@/generated/prisma/enums";
import { mapWithConcurrency } from "@/utils/async";
import { withEmailAccount, withEmailProvider } from "@/utils/middleware";
import prisma from "@/utils/prisma";
import {
  cancelSnoozedThreads,
  scheduleSnoozedThread,
} from "@/utils/snooze/scheduler";
import { unsnoozeThreads } from "@/utils/snooze/unsnooze";

const ENRICH_CONCURRENCY = 5;

export type SnoozedThreadItem = {
  id: string;
  threadId: string;
  scheduledFor: string;
  subject: string;
  from: string;
  snippet: string;
  date: string | null;
  messageCount: number;
};

export type SnoozedMailboxResponse = {
  snoozedThreads: SnoozedThreadItem[];
};

const unsnoozeBodySchema = z.object({
  threadIds: z.array(z.string().min(1)).min(1).max(100),
  unarchive: z.boolean().optional().default(true),
});

const rescheduleBodySchema = z.object({
  threadId: z.string().min(1).max(512),
  scheduledFor: z.coerce
    .date()
    .refine((date) => date.getTime() > Date.now(), {
      message: "Snooze time must be in the future",
    }),
});

export const GET = withEmailProvider(
  "user/snoozed-mailbox",
  async (request) => {
    const { emailAccountId } = request.auth;
    const rows = await prisma.snoozedThread.findMany({
      where: {
        emailAccountId,
        OR: [
          {
            status: {
              in: [SnoozedThreadStatus.PENDING, SnoozedThreadStatus.EXECUTING],
            },
          },
          {
            status: SnoozedThreadStatus.PREPARING,
            OR: [{ archiveStarted: true }, { clientMutationPayloadHash: null }],
          },
        ],
      },
      orderBy: [{ scheduledFor: "asc" }, { updatedAt: "desc" }],
      take: 100,
      select: {
        id: true,
        threadId: true,
        scheduledFor: true,
      },
    });

    const seen = new Set<string>();
    const uniqueRows = rows.filter((row) => {
      if (seen.has(row.threadId)) return false;
      seen.add(row.threadId);
      return true;
    });

    const snoozedThreads = await mapWithConcurrency(
      uniqueRows,
      ENRICH_CONCURRENCY,
      async (row): Promise<SnoozedThreadItem> => {
        try {
          const thread = await request.emailProvider.getThread(row.threadId);
          const latest = thread.messages.at(-1);
          const first = thread.messages[0];
          return {
            id: row.id,
            threadId: row.threadId,
            scheduledFor: row.scheduledFor.toISOString(),
            subject:
              latest?.headers.subject ||
              first?.headers.subject ||
              latest?.subject ||
              "",
            from: latest?.headers.from || first?.headers.from || "",
            snippet: thread.snippet || latest?.snippet || "",
            date: latest?.headers.date || latest?.date || null,
            messageCount: thread.messages.length,
          };
        } catch (error) {
          request.logger.warn("Failed to load snoozed thread details", {
            error,
            threadId: row.threadId,
          });
          return {
            id: row.id,
            threadId: row.threadId,
            scheduledFor: row.scheduledFor.toISOString(),
            subject: "",
            from: "",
            snippet: "",
            date: null,
            messageCount: 1,
          };
        }
      },
    );

    return NextResponse.json({
      snoozedThreads,
    } satisfies SnoozedMailboxResponse);
  },
);

export const PATCH = withEmailAccount(
  "user/snoozed-mailbox",
  async (request) => {
    const { emailAccountId } = request.auth;
    const body = rescheduleBodySchema.parse(await request.json());

    await cancelSnoozedThreads({
      emailAccountId,
      threadIds: [body.threadId],
    });
    const snoozedThread = await scheduleSnoozedThread({
      emailAccountId,
      threadId: body.threadId,
      scheduledFor: body.scheduledFor,
    });

    return NextResponse.json({
      id: snoozedThread.id,
      threadId: snoozedThread.threadId,
      scheduledFor: snoozedThread.scheduledFor.toISOString(),
    });
  },
);

export const DELETE = withEmailProvider(
  "user/snoozed-mailbox",
  async (request) => {
    const { emailAccountId } = request.auth;
    const body = unsnoozeBodySchema.parse(await request.json());

    if (body.unarchive) {
      const { unsnoozedThreadIds } = await unsnoozeThreads({
        emailAccountId,
        logger: request.logger,
        provider: request.emailProvider,
        threadIds: body.threadIds,
      });
      return NextResponse.json({ cancelledThreadIds: unsnoozedThreadIds });
    }

    const cancelledThreadIds = await cancelSnoozedThreads({
      emailAccountId,
      threadIds: body.threadIds,
    });
    return NextResponse.json({ cancelledThreadIds });
  },
);
