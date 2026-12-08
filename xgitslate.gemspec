# frozen_string_literal: true

Gem::Specification.new do |spec|
  spec.name          = "xgitslate"
  spec.version       = "0.1.0"
  spec.authors       = ["sn"]
  spec.email         = ["noreply@example.com"]

  spec.summary       = "A zero-frontmatter, high-contrast publishing theme for GitHub Pages."
  spec.homepage      = "https://github.com/DEIN-USERNAME/xgitslate"
  spec.license       = "MIT"

  spec.files         = `git ls-files -z`.split("\x0").select do |f|
    f.match(%r!^(assets|_layouts|_includes|search\.json|LICENSE|README)!i)
  end

  spec.add_runtime_dependency "jekyll", ">= 3.9"
end
