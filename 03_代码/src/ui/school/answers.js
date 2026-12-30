const SchoolAnswers = {
  show(boxes, q, images) {
    if (!boxes || !q || !images) return;

    const options = Array.isArray(q.options) ? q.options : [];
    const imageOnly = q.type === "image";

    boxes.slice(0, 2).forEach((box, index) => {
      if (!box) return;

      box.replaceChildren();


      const paper = document.createElement("div");
      Object.assign(paper.style, {
        position: "absolute",
        width: "230px",
        height: "125px",
        left: "50%",
        top: "50%",
        transform: "translate(-50%, -50%)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        boxSizing: "border-box"
      });

      const value = options[index];
      const iconId = Array.isArray(q.icons) ? q.icons[index] : null;
      const imageId = imageOnly ? value : iconId;
      const imageUrl = imageId == null ? null : images.get(imageId);
      const hasText = !imageOnly && value != null && String(value) !== "";

      if (imageUrl) {
        const image = document.createElement("img");
        image.src = imageUrl;
        image.alt = "";
        Object.assign(image.style, {
          display: "block",
          objectFit: "contain",
          flex: "0 1 auto",
          maxWidth: "100%",
          maxHeight: hasText ? "52px" : "125px"
        });
        paper.appendChild(image);
      }

      if (hasText) {
        const text = document.createElement("div");
        text.textContent = String(value);
        Object.assign(text.style, {
          width: "100%",
          minHeight: "0",
          flex: "1 1 auto",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxSizing: "border-box",
          overflow: "hidden",
          textAlign: "center",
          whiteSpace: "pre-wrap",
          overflowWrap: "anywhere",
          wordBreak: "break-word",
          fontFamily: "inherit",
          fontWeight: "900",
          color: "#000",
          lineHeight: "1.08",
          fontSize: "64px"
        });
        paper.appendChild(text);

        box.appendChild(paper);
        for (let size = 64; size >= 20; size--) {
          text.style.fontSize = `${size}px`;
          const textRect = text.getBoundingClientRect();
          const paperRect = paper.getBoundingClientRect();
          if (
            text.scrollHeight <= text.clientHeight + 1 &&
            text.scrollWidth <= text.clientWidth + 1 &&
            textRect.height <= paperRect.height + 1 &&
            textRect.width <= paperRect.width + 1
          ) {
            break;
          }
        }
      } else {
        box.appendChild(paper);
      }
    });
  }
};
