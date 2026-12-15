package core

import (
	"path/filepath"
	"strings"

	"github.com/metacubex/mihomo/component/process"
	C "github.com/metacubex/mihomo/constant"
	"github.com/metacubex/mihomo/tunnel"
	"github.com/metacubex/mihomo/tunnel/statistic"
)

func init() {
	statistic.ResolveApplicationTrafficPackage = func(metadata *C.Metadata) string {
		if tunnel.FindProcessMode() == process.FindProcessOff {
			return ""
		}
		path := metadata.ProcessPath
		if path == "" && metadata.SrcIP.IsValid() && metadata.SrcPort != 0 {
			_, path, _ = process.FindProcessName(metadata.NetWork.String(), metadata.SrcIP.Unmap(), int(metadata.SrcPort))
		}
		if !filepath.IsAbs(path) {
			return ""
		}
		return strings.ToLower(filepath.Clean(path))
	}
}
