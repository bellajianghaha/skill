import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { MARKETING_STORAGE_KEY } from "./domain/dataStore";

afterEach(() => {
  window.localStorage.clear();
});

async function navigate(user: ReturnType<typeof userEvent.setup>, label: RegExp) {
  const nav = screen.getByRole("navigation", { name: "主导航" });
  await user.click(within(nav).getByRole("button", { name: label }));
}

describe("INBIKE AI MARKETING workspace", () => {
  it("renders the new workspace navigation without legacy pet or TikTok Shop defaults", async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(screen.getByText("AI MARKETING")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "市场工作台" })).toBeInTheDocument();
    expect(screen.queryByText(/蒸汽梳毛器|逗猫棒|宠物清洁手套|TikTok Shop/)).not.toBeInTheDocument();

    await navigate(user, /达人资源库/);
    expect(screen.getByRole("heading", { name: "达人资源库" })).toBeInTheDocument();
    await navigate(user, /产品资料库/);
    expect(screen.getByRole("heading", { name: "产品资料库" })).toBeInTheDocument();
    await navigate(user, /达人合作/);
    expect(screen.getByRole("heading", { name: "达人合作管理" })).toBeInTheDocument();
    await navigate(user, /跟进记录/);
    expect(screen.getByRole("heading", { name: "达人跟进记录" })).toBeInTheDocument();
    await navigate(user, /样品寄送/);
    expect(screen.getByRole("heading", { name: "样品寄送追踪" })).toBeInTheDocument();
    await navigate(user, /内容与授权/);
    expect(screen.getByRole("heading", { name: "内容素材与授权" })).toBeInTheDocument();
    await navigate(user, /效果与归因/);
    expect(screen.getByRole("heading", { name: "投放效果与成交归因" })).toBeInTheDocument();
    await navigate(user, /数据与备份/);
    expect(screen.getByRole("heading", { name: "数据与备份" })).toBeInTheDocument();
  });

  it("creates a creator and persists its account on the selected Chinese social platform", async () => {
    const user = userEvent.setup();
    render(<App />);
    await navigate(user, /达人资源库/);
    await user.type(screen.getByLabelText(/达人名称/), "骑行日常小A");
    await user.selectOptions(screen.getByLabelText("平台"), "xiaohongshu");
    await user.type(screen.getByLabelText(/达人账号/), "bella_rides");
    await user.type(screen.getByLabelText("粉丝数"), "12000");
    await user.click(screen.getByRole("button", { name: "添加达人" }));

    expect(screen.getByText("骑行日常小A")).toBeInTheDocument();
    expect(screen.getByText("bella_rides")).toBeInTheDocument();
    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(MARKETING_STORAGE_KEY) || "{}");
      expect(saved.data.creators).toHaveLength(1);
      expect(saved.data.creatorAccounts[0].platform).toBe("xiaohongshu");
      expect(saved.data.creatorAccounts[0].followerCount).toBe(12000);
    });

    await user.click(screen.getByRole("button", { name: "添加账号" }));
    expect(screen.getByLabelText("平台")).toHaveValue("douyin");
    await user.type(screen.getByLabelText(/达人账号/), "bella_douyin");
    await user.click(screen.getByRole("button", { name: "添加平台账号" }));
    expect(screen.getByText("bella_douyin")).toBeInTheDocument();
    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(MARKETING_STORAGE_KEY) || "{}");
      expect(saved.data.creators).toHaveLength(1);
      expect(saved.data.creatorAccounts).toHaveLength(2);
      expect(saved.data.creatorAccounts[1].platform).toBe("douyin");
    });
  });

  it("keeps unknown product cost and inventory empty rather than writing zero", async () => {
    const user = userEvent.setup();
    render(<App />);
    await navigate(user, /产品资料库/);
    await user.type(screen.getByLabelText(/产品名称/), "初涧");
    await user.type(screen.getByLabelText("实际售价（元）"), "299");
    await user.click(screen.getByRole("button", { name: "添加产品" }));

    expect(screen.getByText("初涧")).toBeInTheDocument();
    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(MARKETING_STORAGE_KEY) || "{}");
      expect(saved.data.products[0].sellingPrice).toBe(299);
      expect(saved.data.products[0].cost).toBeNull();
      expect(saved.data.products[0].inventory).toBeNull();
    });
  });

  it("does not silently import old TikTok localStorage records as Xiaohongshu or Douyin", async () => {
    const legacy = '[{"username":"legacy_tiktok_creator","product":"legacy"}]';
    window.localStorage.setItem("tiktok-creator-sop-tool.creatorRows.v1", legacy);
    render(<App />);
    await waitFor(() => expect(screen.getByRole("heading", { name: "市场工作台" })).toBeInTheDocument());
    await navigate(userEvent.setup(), /达人资源库/);
    expect(screen.queryByText("legacy_tiktok_creator")).not.toBeInTheDocument();
    expect(window.localStorage.getItem("tiktok-creator-sop-tool.creatorRows.v1")).toBe(legacy);
    const saved = JSON.parse(window.localStorage.getItem(MARKETING_STORAGE_KEY) || "{}");
    expect(saved.data.creators).toEqual([]);
    expect(saved.data.creatorAccounts).toEqual([]);
  });
});
