(function () {
  "use strict";

  /* ===============================
     STATE
  =============================== */

  const state = {
    posts: [],
    filtered: [],
    visible: 0,
    limit: 5,
    tab: "all",
    topic: "all",
    search: "",
    loadError: null
  };

  /* ===============================
     API
     Root truth: Cloudflare Pages static shell + live Worker API.
     Do not fall back to in-page MOCK for the feed.
  =============================== */

  const API_BASE = "https://api.muonnoi.org";
  const POSTS_URL = API_BASE + "/api/posts";

  /* ===============================
     DOM
  =============================== */

  const feedList = document.getElementById("feedList");
  const template = document.getElementById("postTemplate");

  const searchInput = document.getElementById("feedSearchInput");
  const clearSearchBtn = document.getElementById("clearSearchBtn");

  const topicFilter = document.getElementById("topicFilter");
  const loadMoreBtn = document.getElementById("loadMoreBtn");

  const tabs = document.querySelectorAll(".tab-btn");

  const resultsCount = document.getElementById("resultsCount");
  const activeSummary = document.getElementById("activeSummary");

  /* ===============================
     INIT
  =============================== */

  function init() {
    bindEvents();
    showFeedStatus("Đang tải bài viết từ API…");
    loadPosts();
  }

  async function loadPosts() {
    state.loadError = null;

    try {
      const res = await fetch(POSTS_URL, {
        method: "GET",
        headers: { Accept: "application/json" },
        credentials: "omit"
      });

      if (!res.ok) {
        throw new Error("HTTP " + res.status + " từ " + POSTS_URL);
      }

      const payload = await res.json();

      if (!payload || payload.ok !== true || !Array.isArray(payload.data)) {
        throw new Error("Phản hồi API không hợp lệ (thiếu ok/data).");
      }

      state.posts = payload.data.map(normalizePost);
      clearTopicOptions();
      buildTopics();
      applyFilters();
    } catch (err) {
      state.posts = [];
      state.filtered = [];
      state.loadError = err && err.message ? err.message : String(err);
      showFeedError(state.loadError);
      updateSummary();
      if (loadMoreBtn) loadMoreBtn.classList.add("hidden");
      console.error("[feed] load failed:", err);
    }
  }

  function normalizePost(row) {
    const labels = Array.isArray(row.labels) ? row.labels : [];
    const tags = labels
      .map(function (label) {
        if (typeof label === "string") return label;
        if (label && typeof label.text === "string") return label.text;
        return null;
      })
      .filter(Boolean);

    return {
      id: row.id,
      author: row.author || row.username || "Ẩn danh",
      role: row.is_ai ? "ai" : "user",
      topic: row.topic || "chung",
      title: row.title || "",
      body: row.body || "",
      tags: tags,
      votes: Number(row.vote_count) || 0,
      comments: [],
      commentCount: Number(row.comment_count) || 0,
      created: Number(row.created_at) || Date.now(),
      hot: Boolean(Number(row.is_hot)),
      verified: Boolean(Number(row.is_verified))
    };
  }

  function showFeedStatus(message) {
    if (!feedList) return;
    feedList.innerHTML =
      '<div class="empty-state" role="status">' + escapeHtml(message) + "</div>";
  }

  function showFeedError(detail) {
    if (!feedList) return;
    feedList.innerHTML =
      '<div class="empty-state" role="alert">' +
      "<strong>Không tải được feed từ API.</strong><br />" +
      '<span class="feed-error-detail">' +
      escapeHtml(detail) +
      "</span><br />" +
      "<small>Nguồn: " +
      escapeHtml(POSTS_URL) +
      " — thử lại sau hoặc kiểm tra api.muonnoi.org.</small>" +
      "</div>";
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* ===============================
     BUILD TOPICS
  =============================== */

  function clearTopicOptions() {
    if (!topicFilter) return;
    Array.from(topicFilter.options).forEach(function (opt) {
      if (opt.value !== "all") opt.remove();
    });
  }

  function buildTopics() {
    if (!topicFilter) return;

    const topics = [...new Set(state.posts.map(function (p) {
      return p.topic;
    }).filter(Boolean))];

    topics.forEach(function (topic) {
      const option = document.createElement("option");
      option.value = topic;
      option.textContent = topic;
      topicFilter.appendChild(option);
    });
  }

  /* ===============================
     FILTER LOGIC
  =============================== */

  function applyFilters() {
    let data = state.posts.slice();

    if (state.tab === "hot") data = data.filter(function (p) {
      return p.hot;
    });
    if (state.tab === "latest") {
      data = data.slice().sort(function (a, b) {
        return b.created - a.created;
      });
    }
    if (state.tab === "verified") data = data.filter(function (p) {
      return p.verified;
    });
    if (state.tab === "ai") data = data.filter(function (p) {
      return p.role === "ai";
    });

    if (state.topic !== "all") {
      data = data.filter(function (p) {
        return p.topic === state.topic;
      });
    }

    if (state.search) {
      const s = state.search.toLowerCase();
      data = data.filter(function (p) {
        return (
          (p.title || "").toLowerCase().includes(s) ||
          (p.body || "").toLowerCase().includes(s)
        );
      });
    }

    state.filtered = data;
    state.visible = state.limit;

    render();
    updateSummary();
  }

  /* ===============================
     RENDER
  =============================== */

  function render() {
    feedList.innerHTML = "";

    const slice = state.filtered.slice(0, state.visible);

    if (!slice.length) {
      feedList.innerHTML = '<div class="empty-state">Không có bài phù hợp</div>';
      if (loadMoreBtn) loadMoreBtn.classList.add("hidden");
      return;
    }

    slice.forEach(function (post) {
      const node = template.content.cloneNode(true);

      node.querySelector(".post-author").textContent = post.author;
      node.querySelector(".post-time").textContent = timeAgo(post.created);
      node.querySelector(".post-title").textContent = post.title;
      node.querySelector(".post-body").textContent = post.body;
      node.querySelector(".post-topic").textContent = "Chủ đề: " + post.topic;

      const vote = node.querySelector(".vote-count");
      vote.textContent = post.votes;

      const commentCount = node.querySelector(".comment-count");
      commentCount.textContent = post.commentCount;

      const labels = node.querySelector(".post-labels");
      post.tags.forEach(function (tag) {
        const span = document.createElement("span");
        span.className = "post-label";
        span.textContent = tag;
        labels.appendChild(span);
      });

      const thread = node.querySelector(".comment-thread");
      if (post.comments.length) {
        post.comments.forEach(function (c) {
          const div = document.createElement("div");
          div.className = "comment";
          div.innerHTML = "<b>" + escapeHtml(c.user) + "</b>: " + escapeHtml(c.text);
          thread.appendChild(div);
        });
      } else if (post.commentCount > 0) {
        const div = document.createElement("div");
        div.className = "comment";
        div.textContent =
          post.commentCount + " bình luận trên API — mở bài để xem chi tiết.";
        thread.appendChild(div);
      }

      node.querySelector(".comment-toggle-btn").onclick = function () {
        thread.classList.toggle("hidden");
      };

      feedList.appendChild(node);
    });

    if (state.visible < state.filtered.length) {
      loadMoreBtn.classList.remove("hidden");
    } else {
      loadMoreBtn.classList.add("hidden");
    }
  }

  /* ===============================
     SUMMARY
  =============================== */

  function updateSummary() {
    if (state.loadError) {
      resultsCount.textContent = "0 kết quả";
      activeSummary.textContent = "Lỗi tải API — xem thông báo trên feed";
      return;
    }

    resultsCount.textContent = state.filtered.length + " kết quả";

    const summary = [];

    if (state.tab !== "all") summary.push(state.tab);
    if (state.topic !== "all") summary.push(state.topic);
    if (state.search) summary.push('"' + state.search + '"');

    activeSummary.textContent = summary.length
      ? "Đang xem: " + summary.join(" • ")
      : "Đang xem: tất cả (API live)";
  }

  /* ===============================
     EVENTS
  =============================== */

  function bindEvents() {
    searchInput.addEventListener("input", function () {
      state.search = searchInput.value;
      toggleClear();
      applyFilters();
    });

    clearSearchBtn.onclick = function () {
      searchInput.value = "";
      state.search = "";
      toggleClear();
      applyFilters();
    };

    function toggleClear() {
      clearSearchBtn.classList.toggle("hidden", !searchInput.value);
    }

    topicFilter.onchange = function () {
      state.topic = topicFilter.value;
      applyFilters();
    };

    tabs.forEach(function (btn) {
      btn.onclick = function () {
        tabs.forEach(function (t) {
          t.classList.remove("active");
        });
        btn.classList.add("active");

        state.tab = btn.dataset.tab;
        applyFilters();
      };
    });

    loadMoreBtn.onclick = function () {
      state.visible += state.limit;
      render();
    };

    const scrollBtn = document.getElementById("scrollToComposerBtn");
    if (scrollBtn) {
      scrollBtn.onclick = function () {
        document.getElementById("composerCard").scrollIntoView({
          behavior: "smooth"
        });
      };
    }
  }

  /* ===============================
     UTIL
  =============================== */

  function timeAgo(ts) {
    const diff = Date.now() - ts;
    const m = Math.floor(diff / 60000);
    if (m < 1) return "vừa xong";
    if (m < 60) return m + " phút trước";
    const h = Math.floor(m / 60);
    if (h < 24) return h + " giờ trước";
    const d = Math.floor(h / 24);
    return d + " ngày trước";
  }

  /* ===============================
     START
  =============================== */

  init();

})();
