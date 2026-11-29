import { NextResponse } from "next/server";

import { auth } from "@/server/auth";
import { updateUserDashboardTerm } from "@/server/storage/relational";

export async function POST(request: Request) {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const original = body.original as Record<string, unknown> | undefined;
    const updated = body.updated as Record<string, unknown> | undefined;
    const isText = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;

    if (
        !original || !updated ||
        !isText(original.japanese) || !isText(original.kana) || !isText(original.englishDefinition) ||
        !isText(updated.japanese) || !isText(updated.kana) || !isText(updated.englishDefinition)
    ) {
        return NextResponse.json({ error: "Japanese, kana, and definition are required" }, { status: 400 });
    }

    try {
        await updateUserDashboardTerm(
            userId,
            {
                japanese: original.japanese,
                kana: original.kana,
                englishDefinition: original.englishDefinition,
            },
            {
                japanese: updated.japanese.trim(),
                kana: updated.kana.trim(),
                englishDefinition: updated.englishDefinition.trim(),
            },
        );
        return NextResponse.json({ ok: true });
    } catch (error) {
        console.error("Failed to update dashboard term", error);
        return NextResponse.json({ error: "Could not update term" }, { status: 400 });
    }
}
